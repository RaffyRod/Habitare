import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type {
  Notification,
  NotificationRepository,
} from "../../domain/notification.js";
import type { TenantRepository } from "../../domain/tenant.js";

export type CreateNotificationCommand = {
  number: string;
  tenantId: string;
  kind: Notification["kind"];
  issueDate: string;
  /** Rent period (1–12). Defaults from issueDate when omitted. */
  periodYear?: number;
  periodMonth?: number;
  currentRentAmount?: number | null;
  newRentAmount?: number | null;
  percent?: number | null;
  effectiveDate: string;
  contractDate?: string | null;
  letterCity?: string | null;
  subject?: string | null;
  bodyText?: string | null;
  chargeAmount?: number | null;
  filePath?: string | null;
  createdByUserId?: string | null;
};

/** Strip NULs that make Postgres/text drivers throw 500s. */
function sanitizeLetterText(value: string): string {
  return value.replace(/\u0000/g, "").trim();
}

/**
 * Persist a printed/saved tenant notification letter.
 */
export class CreateNotification {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly notifications: NotificationRepository,
  ) {}

  async execute(input: CreateNotificationCommand): Promise<Notification> {
    if (!/^NTF-\d{8}-[0-9A-F]{4}$/i.test(input.number)) {
      throw new ValidationError("ID de notificación inválido");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.issueDate)) {
      throw new ValidationError("Fecha de emisión inválida");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.effectiveDate)) {
      throw new ValidationError("Fecha efectiva inválida");
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) throw new NotFoundError("Inquilino no existe");

    const existing = await this.notifications.findByNumber(input.number);
    if (existing) {
      throw new ConflictError("Ya existe una notificación con ese ID");
    }

    const [y, m] = input.issueDate.split("-").map(Number);
    const periodYear = input.periodYear ?? y;
    const periodMonth = input.periodMonth ?? m;
    if (periodMonth < 1 || periodMonth > 12) {
      throw new ValidationError("Mes inválido");
    }
    const now = new Date();
    const minYear = now.getFullYear() - 5;
    const maxYear = now.getFullYear();
    if (
      !Number.isInteger(periodYear) ||
      periodYear < minYear ||
      periodYear > maxYear
    ) {
      throw new ValidationError(
        `Año de período fuera de rango (${minYear}–${maxYear})`,
      );
    }

    // personalizada: multiple letters per tenant/period are allowed.
    if (input.kind !== "personalizada") {
      const periodDup = await this.notifications.findActiveByTenantKindPeriod(
        input.tenantId,
        input.kind,
        periodYear,
        periodMonth,
      );
      if (periodDup) {
        throw new ConflictError(
          input.kind === "mora"
            ? "Ya existe una mora activa para este inquilino y período"
            : "Ya existe una notificación activa para este inquilino y período",
        );
      }
    }

    let subject = input.subject
      ? sanitizeLetterText(input.subject) || null
      : null;
    let bodyText = input.bodyText
      ? sanitizeLetterText(input.bodyText) || null
      : null;
    const chargeAmount =
      input.chargeAmount === undefined || input.chargeAmount === null
        ? null
        : input.chargeAmount;

    if (input.kind === "personalizada") {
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
    }

    const currentRentAmount =
      input.kind === "personalizada" ? null : (input.currentRentAmount ?? null);
    const percent =
      input.kind === "personalizada" ? null : (input.percent ?? null);
    let newRentAmount =
      input.kind === "personalizada" ? null : (input.newRentAmount ?? null);
    if (
      newRentAmount == null &&
      input.kind === "mora" &&
      currentRentAmount != null &&
      percent != null
    ) {
      const mora = Math.round(currentRentAmount * percent) / 100;
      newRentAmount = Math.round((currentRentAmount + mora) * 100) / 100;
    }

    return this.notifications.create({
      number: input.number.toUpperCase(),
      tenantId: input.tenantId,
      kind: input.kind,
      issueDate: input.issueDate,
      periodYear,
      periodMonth,
      currentRentAmount,
      newRentAmount,
      percent,
      effectiveDate: input.effectiveDate,
      contractDate: input.contractDate ?? null,
      letterCity: input.letterCity ?? null,
      subject,
      bodyText,
      chargeAmount: input.kind === "personalizada" ? chargeAmount : null,
      status: "emitida",
      filePath: input.filePath ?? null,
      createdByUserId: input.createdByUserId ?? null,
    });
  }
}
