import {
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  Notification,
  NotificationRepository,
} from "../../domain/notification.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";

export type UpdateNotificationCommand = {
  notificationId: string;
  kind: Notification["kind"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  status: Notification["status"];
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Admin-only notification edit with password confirmation.
 */
export class UpdateNotification {
  constructor(
    private readonly notifications: NotificationRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateNotificationCommand): Promise<Notification> {
    if (input.actorRole !== "admin") {
      throw new ForbiddenError(
        "Solo el administrador puede editar notificaciones",
      );
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.issueDate)) {
      throw new ValidationError("Fecha de emisión inválida");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) {
      throw new ValidationError("Fecha efectiva inválida");
    }
    if (input.periodMonth < 1 || input.periodMonth > 12) {
      throw new ValidationError("Mes inválido");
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

    const existing = await this.notifications.findById(input.notificationId);
    if (!existing) throw new NotFoundError("Notificación no encontrada");

    const updated = await this.notifications.update(input.notificationId, {
      kind: input.kind,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      currentRentAmount: input.currentRentAmount,
      newRentAmount: input.newRentAmount,
      percent: input.percent,
      effectiveDate: input.effectiveDate,
      contractDate: input.contractDate,
      letterCity: input.letterCity,
      status: input.status,
    });
    if (!updated) throw new NotFoundError("Notificación no encontrada");

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "settings",
      entityId: updated.id,
      summary: `Editó notificación ${updated.number}`,
      metadata: { number: updated.number, kind: updated.kind },
    });

    return updated;
  }
}
