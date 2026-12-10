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
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin puede editar notificaciones",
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

    const kind =
      existing.kind === "mora" || input.kind === "mora" ? "mora" : input.kind;
    let nextStatus = input.status;
    let statusMeta: {
      statusChangedByUserId?: string | null;
      statusChangedByUsername?: string | null;
      statusChangedAt?: Date | null;
    } = {};

    if (kind === "mora") {
      const from = existing.status;
      const to = input.status;
      if (from !== to) {
        const allowed =
          (from === "emitida" && to === "cobrada") ||
          (from === "emitida" && to === "desestimada") ||
          (from === "desestimada" && to === "emitida") ||
          (from === "cobrada" && to === "emitida");
        if (!allowed) {
          throw new ValidationError(
            `Transición de mora no permitida: ${from} → ${to}`,
          );
        }
        statusMeta = {
          statusChangedByUserId: input.actorUserId,
          statusChangedByUsername: input.actorUsername,
          statusChangedAt: new Date(),
        };
      }
      nextStatus = to;
    }

    const periodChanged =
      input.periodYear !== existing.periodYear ||
      input.periodMonth !== existing.periodMonth ||
      kind !== existing.kind;
    if (periodChanged && nextStatus !== "anulada") {
      const clash = await this.notifications.findActiveByTenantKindPeriod(
        existing.tenantId,
        kind,
        input.periodYear,
        input.periodMonth,
      );
      if (clash && clash.id !== existing.id) {
        throw new ConflictError(
          kind === "mora"
            ? "Ya existe una mora activa para este inquilino y período"
            : "Ya existe una notificación activa para este inquilino y período",
        );
      }
    }

    const updated = await this.notifications.update(input.notificationId, {
      kind,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      currentRentAmount: input.currentRentAmount,
      newRentAmount: input.newRentAmount,
      percent: input.percent,
      effectiveDate: input.effectiveDate,
      contractDate: input.contractDate,
      letterCity: input.letterCity,
      status: nextStatus,
      ...statusMeta,
    });
    if (!updated) throw new NotFoundError("Notificación no encontrada");

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "notification",
      entityId: updated.id,
      summary: `Editó notificación ${updated.number}`,
      metadata: {
        number: updated.number,
        kind: updated.kind,
        fromStatus: existing.status,
        toStatus: updated.status,
      },
    });

    return updated;
  }
}
