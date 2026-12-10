import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  Notification,
  NotificationRepository,
  NotificationStatus,
} from "../../domain/notification.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";

export type UpdateMoraStatusCommand = {
  notificationId: string;
  status: Extract<NotificationStatus, "emitida" | "cobrada" | "desestimada">;
  adminPassword?: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

function isPrivileged(role: UserRole): boolean {
  return role === "admin" || role === "super_admin";
}

/**
 * Transition mora notification status with password when required.
 * emitida→cobrada: any user with generate permission (no password).
 * emitida→desestimada / desestimada→emitida: admin/superadmin + password.
 */
export class UpdateMoraStatus {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateMoraStatusCommand): Promise<Notification> {
    const existing = await this.notifications.findById(input.notificationId);
    if (!existing) throw new NotFoundError("Notificación no encontrada");
    if (existing.kind !== "mora") {
      throw new ValidationError("Solo aplica a notificaciones de mora");
    }

    const from = existing.status;
    const to = input.status;
    const needsPassword =
      (from === "emitida" && to === "desestimada") ||
      (from === "desestimada" && to === "emitida") ||
      (from === "cobrada" && to === "emitida");

    if (from === "emitida" && to === "cobrada") {
      // allowed for generate role (no password)
    } else if (needsPassword) {
      if (!isPrivileged(input.actorRole)) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede realizar esta acción",
        );
      }
      await this.assertPassword(input);
    } else {
      throw new ValidationError(
        `Transición de estatus no permitida: ${from} → ${to}`,
      );
    }

    const updated = await this.notifications.updateStatus(existing.id, {
      status: to,
      expectedStatus: from,
      statusChangedByUserId: input.actorUserId,
      statusChangedByUsername: input.actorUsername,
      statusChangedAt: new Date(),
    });
    if (!updated) {
      throw new ConflictError("El estatus cambió; recarga e intenta de nuevo");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "notification",
      entityId: updated.id,
      summary: `Mora ${updated.number}: ${from} → ${to}`,
      metadata: {
        number: updated.number,
        from,
        to,
      },
    });

    return updated;
  }

  private async assertPassword(input: UpdateMoraStatusCommand): Promise<void> {
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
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
  }
}
