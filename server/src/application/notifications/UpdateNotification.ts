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
  subject?: string | null;
  bodyText?: string | null;
  chargeAmount?: number | null;
  status: Notification["status"];
  /** Required when changing mora status to desestimada. */
  reason?: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/** Strip NULs that make Postgres/text drivers throw 500s. */
function sanitizeLetterText(value: string): string {
  return value.replace(/\u0000/g, "").trim();
}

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

    // Sticky kinds: once mora / personalizada, kind cannot leave that letter type.
    // Mora still wins when converting aumento/desalojo → mora; personalizada is not
    // swallowed by a mora payload (that previously wiped subject/body/charge).
    const kind =
      existing.kind === "mora"
        ? "mora"
        : existing.kind === "personalizada"
          ? "personalizada"
          : input.kind === "mora"
            ? "mora"
            : input.kind === "personalizada"
              ? "personalizada"
              : input.kind;
    let nextStatus = input.status;
    let statusMeta: {
      statusChangedByUserId?: string | null;
      statusChangedByUsername?: string | null;
      statusChangedAt?: Date | null;
      statusReason?: string | null;
    } = {};

    if (kind !== "mora") {
      if (input.status !== "emitida" && input.status !== "anulada") {
        throw new ValidationError(
          "Solo notificaciones de mora admiten cobrada/desestimada",
        );
      }
    }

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
        let statusReason: string | null = existing.statusReason;
        if (to === "desestimada") {
          const reason = (input.reason ?? "").trim();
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
          statusReason = reason;
        } else if (to === "emitida") {
          statusReason = null;
        }
        statusMeta = {
          statusChangedByUserId: input.actorUserId,
          statusChangedByUsername: input.actorUsername,
          statusChangedAt: new Date(),
          statusReason,
        };
      }
      nextStatus = to;
    }

    let subject =
      input.subject !== undefined
        ? input.subject
          ? sanitizeLetterText(input.subject) || null
          : null
        : existing.subject;
    let bodyText =
      input.bodyText !== undefined
        ? input.bodyText
          ? sanitizeLetterText(input.bodyText) || null
          : null
        : existing.bodyText;
    let chargeAmount =
      input.chargeAmount !== undefined
        ? input.chargeAmount
        : existing.chargeAmount;

    if (kind === "personalizada") {
      if (!subject) {
        throw new ValidationError(
          "Asunto requerido para notificación personalizada",
        );
      }
      if (!bodyText) {
        throw new ValidationError(
          "Cuerpo requerido para notificación personalizada",
        );
      }
      if (subject.length > 240) {
        throw new ValidationError("Asunto demasiado largo");
      }
      if (
        chargeAmount !== null &&
        (!Number.isFinite(chargeAmount) || chargeAmount < 0)
      ) {
        throw new ValidationError("Monto a cobrar inválido");
      }
    } else {
      subject = null;
      bodyText = null;
      chargeAmount = null;
    }

    const periodChanged =
      input.periodYear !== existing.periodYear ||
      input.periodMonth !== existing.periodMonth ||
      kind !== existing.kind;
    if (periodChanged && nextStatus !== "anulada" && kind !== "personalizada") {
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
      currentRentAmount:
        kind === "personalizada" ? null : input.currentRentAmount,
      newRentAmount: kind === "personalizada" ? null : input.newRentAmount,
      percent: kind === "personalizada" ? null : input.percent,
      effectiveDate: input.effectiveDate,
      contractDate: input.contractDate,
      letterCity: input.letterCity,
      subject,
      bodyText,
      chargeAmount,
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
      summary:
        updated.status === "desestimada" && updated.statusReason
          ? `Editó notificación ${updated.number} · Motivo: ${updated.statusReason}`
          : `Editó notificación ${updated.number}`,
      metadata: {
        number: updated.number,
        kind: updated.kind,
        fromStatus: existing.status,
        toStatus: updated.status,
        ...(updated.statusReason ? { reason: updated.statusReason } : {}),
      },
    });

    return updated;
  }
}
