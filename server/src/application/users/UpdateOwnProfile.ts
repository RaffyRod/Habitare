import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { User, UserRepository } from "../../domain/user.js";

export type UpdateOwnProfileInput = {
  userId: string;
  displayName?: string;
  email?: string | null;
  currentPassword?: string;
  newPassword?: string;
  actorUsername: string;
};

export class UpdateOwnProfile {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateOwnProfileInput): Promise<User> {
    const current = await this.users.findByIdWithSecrets(input.userId);
    if (!current || !current.isActive) {
      throw new NotFoundError("Usuario no encontrado");
    }

    const patch: {
      displayName?: string;
      email?: string | null;
      passwordHash?: string;
    } = {};

    if (input.displayName !== undefined) {
      const name = input.displayName.trim();
      if (!name) {
        throw new ValidationError("El nombre es obligatorio");
      }
      patch.displayName = name;
    }

    if (input.email !== undefined) {
      const email = input.email?.trim() || null;
      if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        throw new ValidationError("Correo inválido");
      }
      patch.email = email;
    }

    if (input.newPassword !== undefined && input.newPassword.length > 0) {
      if (!input.currentPassword) {
        throw new ValidationError("Indica la contraseña actual");
      }
      if (input.newPassword.length < 6) {
        throw new ValidationError(
          "La nueva contraseña debe tener al menos 6 caracteres",
        );
      }
      const ok = await this.passwords.verify(
        current.passwordHash,
        input.currentPassword,
      );
      if (!ok) {
        throw new UnauthorizedError("Contraseña actual incorrecta");
      }
      patch.passwordHash = await this.passwords.hash(input.newPassword);
    }

    if (Object.keys(patch).length === 0) {
      throw new ValidationError("No hay cambios para guardar");
    }

    const updated = await this.users.updateProfile(input.userId, patch);
    if (!updated) {
      throw new NotFoundError("Usuario no encontrado");
    }

    await this.audit.create({
      actorUserId: input.userId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "user",
      entityId: input.userId,
      summary: `Actualizó su perfil (${updated.username})`,
      metadata: {
        fields: Object.keys(patch).filter((k) => k !== "passwordHash"),
        passwordChanged: Boolean(patch.passwordHash),
      },
    });

    return updated;
  }
}
