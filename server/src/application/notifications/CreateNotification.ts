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
  filePath?: string | null;
  createdByUserId?: string | null;
};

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

    const currentRentAmount = input.currentRentAmount ?? null;
    const percent = input.percent ?? null;
    let newRentAmount = input.newRentAmount ?? null;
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
      status: "emitida",
      filePath: input.filePath ?? null,
      createdByUserId: input.createdByUserId ?? null,
    });
  }
}
