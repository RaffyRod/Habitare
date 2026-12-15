import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import {
  isPrivilegedAdmin,
  type UserRepository,
  type UserRole,
} from "../../domain/user.js";

export type ReactivateTenantCommand = {
  tenantId: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Admin-only reverse of baja: requires password and clears inactiveFrom.
 */
export class ReactivateTenant {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: ReactivateTenantCommand): Promise<Tenant> {
    if (!isPrivilegedAdmin(input.actorRole)) {
      throw new ForbiddenError(
        "Solo admin o superadmin puede reactivar inquilinos",
      );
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
    if (tenant.isActive) {
      throw new ValidationError("El inquilino ya está activo");
    }

    const occupant = (await this.tenants.list()).find(
      (t) =>
        t.isActive &&
        t.id !== tenant.id &&
        t.section === tenant.section &&
        t.apartment === tenant.apartment,
    );
    if (occupant) {
      throw new ConflictError(
        `Ya hay un inquilino activo en ${tenant.section}-${tenant.apartment} (${occupant.fullName})`,
        {
          existingTenantId: occupant.id,
          section: tenant.section,
          apartment: tenant.apartment,
        },
      );
    }

    const updated = await this.tenants.reactivate(input.tenantId);
    if (!updated) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "reactivate",
      entityType: "tenant",
      entityId: updated.id,
      summary: `Reactivó a ${updated.fullName} (${updated.apartment})`,
      metadata: {},
    });

    return updated;
  }
}
