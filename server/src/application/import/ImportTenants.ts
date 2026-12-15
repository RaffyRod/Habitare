import type { AuditLogRepository } from "../../domain/audit.js";
import { ForbiddenError, ValidationError } from "../../domain/errors.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { TenantRentRateRepository } from "../../domain/tenantRentRate.js";
import type { UnitRepository } from "../../domain/unit.js";
import { isPrivilegedAdmin, type UserRole } from "../../domain/user.js";
import {
  earliestPeriodFromIsoDates,
  notifyMoneyMoveRange,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";
import { syncUnitOccupancyNotes } from "../units/syncUnitOccupancyNotes.js";
import {
  parseTenantImportFile,
  type ParsedImportRow,
} from "./parseTenantImport.js";

export type ImportTenantsInput = {
  filename: string;
  contentBase64: string;
  defaultPaymentDay?: number;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

export type ImportTenantsResult = {
  created: number;
  updated: number;
  unitsCreated: number;
  total: number;
  errors: { row: number; message: string }[];
};

function todayIso(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

/**
 * Bulk tenant create/update from CSV/XLSX.
 * Rent changes go through versioned rates (same invariant as AdjustTenantRent).
 */
export class ImportTenants {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly units: UnitRepository,
    private readonly audit: AuditLogRepository,
    private readonly rentRates?: TenantRentRateRepository | null,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: ImportTenantsInput): Promise<ImportTenantsResult> {
    if (!input.contentBase64?.trim()) {
      throw new ValidationError("Archivo vacío");
    }
    const buffer = Buffer.from(input.contentBase64, "base64");
    if (buffer.length === 0) {
      throw new ValidationError("Archivo vacío");
    }
    if (buffer.length > 8 * 1024 * 1024) {
      throw new ValidationError("El archivo supera 8 MB");
    }

    const defaultPaymentDay = input.defaultPaymentDay ?? 5;
    const rows = parseTenantImportFile(
      buffer,
      input.filename,
      defaultPaymentDay,
    );

    let created = 0;
    let updated = 0;
    let unitsCreated = 0;
    const errors: ImportTenantsResult["errors"] = [];
    const rentTouchIsos: string[] = [];

    for (const row of rows) {
      try {
        const unitTouched = await this.ensureUnit(row);
        if (unitTouched) unitsCreated += 1;

        const existing = await this.tenants.findBySectionApartment(
          row.section,
          row.apartment,
        );
        if (existing) {
          const rentChanged = row.rentAmount !== existing.rentAmount;
          if (rentChanged) {
            if (!isPrivilegedAdmin(input.actorRole)) {
              throw new ForbiddenError(
                "Solo admin o superadmin pueden cambiar el alquiler al importar",
              );
            }
            if (this.rentRates) {
              await this.applyRentChange(existing.id, existing, row.rentAmount);
              rentTouchIsos.push(
                existing.rentStartsOn ??
                  existing.createdAt.toISOString().slice(0, 10),
                todayIso(),
              );
            }
          }
          await this.tenants.update(existing.id, {
            section: row.section,
            apartment: row.apartment,
            fullName: row.fullName,
            // Preserve existing phone/expiry when the import row leaves them empty.
            ...(row.phone ? { phone: row.phone } : {}),
            ...(rentChanged ? { rentAmount: row.rentAmount } : {}),
            paymentDay: row.paymentDay,
            ...(row.contractExpiresOn
              ? { contractExpiresOn: row.contractExpiresOn }
              : {}),
          });
          updated += 1;
        } else {
          const createdTenant = await this.tenants.create({
            section: row.section,
            apartment: row.apartment,
            fullName: row.fullName,
            phone: row.phone,
            rentAmount: row.rentAmount,
            paymentDay: row.paymentDay,
            rentStartsOn: todayIso(),
            contractExpiresOn: row.contractExpiresOn,
          });
          if (this.rentRates) {
            const effectiveFrom =
              createdTenant.rentStartsOn ??
              createdTenant.createdAt.toISOString().slice(0, 10);
            await this.rentRates.create({
              tenantId: createdTenant.id,
              amount: createdTenant.rentAmount,
              effectiveFrom,
              createdByUserId: null,
            });
            rentTouchIsos.push(effectiveFrom);
          }
          created += 1;
        }
        await syncUnitOccupancyNotes(
          this.units,
          row.section,
          row.apartment,
          row.fullName,
        );
      } catch (err) {
        errors.push({
          row: row.sourceRow,
          message: err instanceof Error ? err.message : String(err),
        });
      }
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "tenant",
      entityId: input.actorUserId,
      summary: `Importó inquilinos (${created} nuevos, ${updated} actualizados)`,
      metadata: {
        filename: input.filename,
        created,
        updated,
        unitsCreated,
        errorCount: errors.length,
      },
    });

    if (rentTouchIsos.length > 0) {
      const start = earliestPeriodFromIsoDates(rentTouchIsos);
      await notifyMoneyMoveRange(this.afterMoneyMove, start.year, start.month);
    }

    return {
      created,
      updated,
      unitsCreated,
      total: rows.length,
      errors,
    };
  }

  /**
   * Seed prior rate when missing, then append a new rate from today when possible.
   */
  private async applyRentChange(
    tenantId: string,
    existing: {
      rentAmount: number;
      rentStartsOn: string | null;
      createdAt: Date;
    },
    newAmount: number,
  ): Promise<void> {
    if (!this.rentRates) return;
    if (!Number.isFinite(newAmount) || newAmount <= 0) {
      throw new ValidationError("El alquiler debe ser mayor que 0");
    }
    const occupancyStart =
      existing.rentStartsOn ?? existing.createdAt.toISOString().slice(0, 10);
    let rates = await this.rentRates.listByTenantId(tenantId);
    if (rates.length === 0) {
      await this.rentRates.create({
        tenantId,
        amount: existing.rentAmount,
        effectiveFrom: occupancyStart,
        createdByUserId: null,
      });
      rates = await this.rentRates.listByTenantId(tenantId);
    }
    const latestFrom = rates
      .map((r) => r.effectiveFrom)
      .reduce((max, d) => (d > max ? d : max), occupancyStart);
    const effectiveFrom = todayIso();
    if (effectiveFrom <= latestFrom) {
      // Same-day re-import: update the latest rate in place (Contabilidad reads rates).
      const latest = rates.filter((r) => r.effectiveFrom === latestFrom).at(-1);
      if (latest) {
        await this.rentRates.updateAmount(latest.id, newAmount);
      }
      return;
    }
    await this.rentRates.create({
      tenantId,
      amount: newAmount,
      effectiveFrom,
      createdByUserId: null,
    });
  }

  private async ensureUnit(row: ParsedImportRow): Promise<boolean> {
    const existing = await this.units.findBySectionApartment(
      row.section,
      row.apartment,
    );
    if (existing) return false;
    await this.units.create({
      section: row.section,
      apartment: row.apartment,
      notes: "Creada por importación",
    });
    return true;
  }
}
