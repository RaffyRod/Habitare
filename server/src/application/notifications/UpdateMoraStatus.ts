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
  /** Required when transitioning to desestimada (3–500 chars). */
  reason?: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

function isPrivileged(role: UserRole): boolean {
  return role === "admin" || role === "super_admin";
}

function normalizeDismissReason(raw: string | undefined): string {
  const reason = (raw ?? "").trim();
  if (reason.length < 3) {
    throw new ValidationError(
      "Debe indicar el motivo de desestimación (mín. 3 caracteres)",
    );
  }
  if (reason.length > 500) {
    throw new ValidationError(
      "El motivo de desestimación no puede superar 500 caracteres",
    );
  }
  return reason;
}

/**
 * Transition mora notification status with password when required.
 * emitida→cobrada: any user with generate permission (no password).
 * emitida→desestimada: admin/superadmin + password + reason.
 * desestimada→emitida / cobrada→emitida: admin/superadmin + password.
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

    let statusReason: string | null = existing.statusReason;

    if (from === "emitida" && to === "cobrada") {
      // allowed for generate role (no password); leave any prior reason alone
    } else if (needsPassword) {
      if (!isPrivileged(input.actorRole)) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede realizar esta acción",
        );
      }
      await this.assertPassword(input);
      if (to === "desestimada") {
        statusReason = normalizeDismissReason(input.reason);
      } else if (to === "emitida") {
        statusReason = null;
      }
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
      statusReason,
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
      summary:
        to === "desestimada" && statusReason
          ? `Mora ${updated.number}: ${from} → ${to} · Motivo: ${statusReason}`
          : `Mora ${updated.number}: ${from} → ${to}`,
      metadata: {
        number: updated.number,
        from,
        to,
        ...(statusReason ? { reason: statusReason } : {}),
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
