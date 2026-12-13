import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import type { UnitRepository } from "../../domain/unit.js";
import {
  isPrivilegedAdmin,
  type UserRepository,
  type UserRole,
} from "../../domain/user.js";

export type DeactivateTenantCommand = {
  tenantId: string;
  inactiveFrom: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
  /** When true, unit notes become Disponible/Available in the same action. */
  markUnitAvailable?: boolean;
  /** Localized note written when markUnitAvailable is true. */
  availableNote?: string;
};

/**
 * Admin-only tenant baja: requires password confirmation and stop date.
 * Receipts and counting stop from inactiveFrom onward.
 * Optionally marks the unit Disponible when the admin checks that box.
 */
export class DeactivateTenant {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly units?: UnitRepository,
  ) {}

  async execute(input: DeactivateTenantCommand): Promise<Tenant> {
    if (!isPrivilegedAdmin(input.actorRole)) {
      throw new ForbiddenError(
        "Solo admin o superadmin puede dar de baja inquilinos",
      );
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.inactiveFrom)) {
      throw new ValidationError("Fecha de baja inválida");
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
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
      throw new ValidationError("El inquilino ya está dado de baja");
    }

    const inactiveFromDate = new Date(`${input.inactiveFrom}T00:00:00`);
    const alta = new Date(
      tenant.createdAt.getFullYear(),
      tenant.createdAt.getMonth(),
      tenant.createdAt.getDate(),
    );
    if (inactiveFromDate < alta) {
      throw new ValidationError(
        "La fecha de baja no puede ser anterior al alta del inquilino",
      );
    }

    const updated = await this.tenants.deactivate(input.tenantId, {
      inactiveFrom: input.inactiveFrom,
    });
    if (!updated) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    const markAvailable = Boolean(input.markUnitAvailable);
    if (markAvailable && this.units) {
      const unit = await this.units.findBySectionApartment(
        updated.section,
        updated.apartment,
      );
      if (unit) {
        const notes = input.availableNote?.trim() || "Disponible";
        if ((unit.notes ?? "") !== notes) {
          await this.units.update(unit.id, { notes });
        }
      }
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "deactivate",
      entityType: "tenant",
      entityId: updated.id,
      summary: markAvailable
        ? `Dio de baja a ${updated.fullName} (${updated.apartment}) desde ${input.inactiveFrom} · unidad Disponible`
        : `Dio de baja a ${updated.fullName} (${updated.apartment}) desde ${input.inactiveFrom}`,
      metadata: {
        inactiveFrom: input.inactiveFrom,
        markUnitAvailable: markAvailable,
      },
    });

    return updated;
  }
}
