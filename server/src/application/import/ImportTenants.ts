import type { AuditLogRepository } from "../../domain/audit.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { UnitRepository } from "../../domain/unit.js";
import type { UserRole } from "../../domain/user.js";
import { ValidationError } from "../../domain/errors.js";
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

export class ImportTenants {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly units: UnitRepository,
    private readonly audit: AuditLogRepository,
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

    for (const row of rows) {
      try {
        const unitTouched = await this.ensureUnit(row);
        if (unitTouched) unitsCreated += 1;

        const existing = await this.tenants.findBySectionApartment(
          row.section,
          row.apartment,
        );
        if (existing) {
          await this.tenants.update(existing.id, {
            section: row.section,
            apartment: row.apartment,
            fullName: row.fullName,
            phone: row.phone,
            rentAmount: row.rentAmount,
            paymentDay: row.paymentDay,
            contractExpiresOn: row.contractExpiresOn,
          });
          updated += 1;
        } else {
          await this.tenants.create({
            section: row.section,
            apartment: row.apartment,
            fullName: row.fullName,
            phone: row.phone,
            rentAmount: row.rentAmount,
            paymentDay: row.paymentDay,
            contractExpiresOn: row.contractExpiresOn,
          });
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

    return {
      created,
      updated,
      unitsCreated,
      total: rows.length,
      errors,
    };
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
