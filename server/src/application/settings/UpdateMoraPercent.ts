import { eq } from "drizzle-orm";
import type { AuditLogRepository } from "../../domain/audit.js";
import {
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";

export type UpdateMoraPercentCommand = {
  moraPercent: number;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Persist mora % in app_settings (admin/superadmin + password).
 */
export class UpdateMoraPercent {
  constructor(
    private readonly db: Db["db"],
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateMoraPercentCommand): Promise<number> {
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin puede cambiar el % de mora",
      );
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    if (
      !Number.isFinite(input.moraPercent) ||
      input.moraPercent < 0 ||
      input.moraPercent > 100
    ) {
      throw new ValidationError("% de mora inválido");
    }

    const actor = await this.users.findByUsername(input.actorUsername);
    if (!actor || actor.id !== input.actorUserId) {
      throw new UnauthorizedError("Sesión inválida");
    }
    const ok = await this.passwords.verify(
      actor.passwordHash,
      input.adminPassword,
    );
    if (!ok) throw new UnauthorizedError("Contraseña incorrecta");

    await this.db
      .update(appSettings)
      .set({
        moraPercent: String(input.moraPercent),
        updatedAt: new Date(),
      })
      .where(eq(appSettings.id, 1));

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "settings",
      // audit_logs.entity_id is uuid; app_settings uses integer id=1
      entityId: input.actorUserId,
      summary: `Actualizó % de mora a ${input.moraPercent}%`,
      metadata: { moraPercent: input.moraPercent },
    });

    return input.moraPercent;
  }
}
