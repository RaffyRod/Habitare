import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { UnitRepository } from "../../domain/unit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";

export type DeleteUnitCommand = {
  id: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Admin-only hard delete of a unit with password confirmation.
 * Blocks deletion when an active tenant occupies the same section+apartment.
 */
export class DeleteUnit {
  constructor(
    private readonly units: UnitRepository,
    private readonly tenants: TenantRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: DeleteUnitCommand): Promise<void> {
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError("Solo el administrador puede borrar unidades");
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

    const existing = await this.units.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Unidad no encontrada");
    }

    const tenants = await this.tenants.list();
    const occupant = tenants.find(
      (t) =>
        t.isActive &&
        t.section.trim().toUpperCase() ===
          existing.section.trim().toUpperCase() &&
        t.apartment.trim().toUpperCase() ===
          existing.apartment.trim().toUpperCase(),
    );
    if (occupant) {
      throw new ConflictError(
        `No se puede borrar ${existing.apartment}: ${occupant.fullName} está activo en esa unidad`,
      );
    }

    const deleted = await this.units.delete(input.id);
    if (!deleted) {
      throw new NotFoundError("Unidad no encontrada");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "delete",
      entityType: "unit",
      entityId: existing.id,
      summary: `Borró unidad ${existing.apartment} (sección ${existing.section})`,
      metadata: {
        section: existing.section,
        apartment: existing.apartment,
        notes: existing.notes,
      },
    });
  }
}
