import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import type { TenantRentRateRepository } from "../../domain/tenantRentRate.js";
import { isoDateOnly } from "../../domain/tenantRentRate.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import {
  earliestPeriodFromIsoDates,
  notifyMoneyMoveRange,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type AdjustTenantRentCommand = {
  tenantId: string;
  newRentAmount: number;
  effectiveDate: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

export type AdjustTenantRentResult = {
  tenant: Tenant;
  previousAmount: number;
  newAmount: number;
  effectiveDate: string;
  /** Latest rate start after this adjustment (for UI min dates). */
  latestRentEffectiveFrom: string;
};

/**
 * Schedules a versioned rent change from an effective date.
 * Past cobros keep the prior amount; requires admin/superadmin password.
 */
export class AdjustTenantRent {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly rentRates: TenantRentRateRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(
    input: AdjustTenantRentCommand,
  ): Promise<AdjustTenantRentResult> {
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin pueden ajustar el alquiler",
      );
    }
    if (!input.adminPassword?.trim()) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    if (!Number.isFinite(input.newRentAmount) || input.newRentAmount <= 0) {
      throw new ValidationError("El nuevo monto debe ser mayor que 0");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) {
      throw new ValidationError("Fecha de efectividad inválida");
    }

    const actor = await this.users.findByUsername(input.actorUsername);
    if (!actor || actor.id !== input.actorUserId) {
      throw new UnauthorizedError("Sesión inválida");
    }
    const passwordOk = await this.passwords.verify(
      actor.passwordHash,
      input.adminPassword,
    );
    if (!passwordOk) {
      throw new UnauthorizedError("Contraseña incorrecta");
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundError("Inquilino no encontrado");
    }
    if (!tenant.isActive) {
      throw new ValidationError(
        "No se puede ajustar el alquiler de un inquilino de baja",
      );
    }

    const previousAmount = tenant.rentAmount;
    const effectiveDate = isoDateOnly(input.effectiveDate);
    /** Occupancy / expected-rent start — never moved by a rate adjustment. */
    const occupancyStart = isoDateOnly(
      tenant.rentStartsOn ?? tenant.createdAt.toISOString().slice(0, 10),
    );

    let rates = await this.rentRates.listByTenantId(tenant.id);
    if (rates.length === 0) {
      await this.rentRates.create({
        tenantId: tenant.id,
        amount: previousAmount,
        effectiveFrom: occupancyStart,
        createdByUserId: null,
      });
      rates = await this.rentRates.listByTenantId(tenant.id);
    }

    const latestRateFrom = rates.reduce((max, r) => {
      const from = isoDateOnly(r.effectiveFrom);
      return from > max ? from : max;
    }, occupancyStart);
    if (effectiveDate <= latestRateFrom) {
      throw new ValidationError(
        `La fecha de efectividad debe ser posterior al inicio de la tarifa actual (${latestRateFrom})`,
      );
    }

    const clash = rates.some(
      (r) => isoDateOnly(r.effectiveFrom) === effectiveDate,
    );
    if (clash) {
      throw new ValidationError(
        "Ya existe un ajuste de alquiler en esa fecha de efectividad",
      );
    }

    await this.rentRates.create({
      tenantId: tenant.id,
      amount: input.newRentAmount,
      effectiveFrom: effectiveDate,
      createdByUserId: input.actorUserId,
    });

    const updated = await this.tenants.update(tenant.id, {
      rentAmount: input.newRentAmount,
    });
    if (!updated) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "tenant",
      entityId: updated.id,
      summary: `Ajustó alquiler de ${updated.fullName} (${updated.apartment}): ${previousAmount} → ${input.newRentAmount} desde ${input.effectiveDate}`,
      metadata: {
        previousAmount,
        newAmount: input.newRentAmount,
        effectiveDate: input.effectiveDate,
      },
    });

    const start = earliestPeriodFromIsoDates([occupancyStart, effectiveDate]);
    await notifyMoneyMoveRange(this.afterMoneyMove, start.year, start.month);

    return {
      tenant: updated,
      previousAmount,
      newAmount: input.newRentAmount,
      effectiveDate,
      latestRentEffectiveFrom: effectiveDate,
    };
  }
}
