import { and, desc, eq, ne } from "drizzle-orm";
import type {
  CreateNotificationInput,
  Notification,
  NotificationKind,
  NotificationRepository,
  UpdateNotificationInput,
  UpdateNotificationStatusInput,
} from "../../domain/notification.js";
import type { Db } from "./client.js";
import { notifications } from "./schema.js";

function toNum(v: string | null): number | null {
  if (v === null || v === undefined) return null;
  return Number(v);
}

function toNotification(row: typeof notifications.$inferSelect): Notification {
  return {
    id: row.id,
    number: row.number,
    tenantId: row.tenantId,
    kind: row.kind,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    currentRentAmount: toNum(row.currentRentAmount),
    newRentAmount: toNum(row.newRentAmount),
    percent: toNum(row.percent),
    effectiveDate: row.effectiveDate,
    contractDate: row.contractDate,
    letterCity: row.letterCity,
    subject: row.subject,
    bodyText: row.bodyText,
    chargeAmount: toNum(row.chargeAmount),
    status: row.status,
    filePath: row.filePath,
    statusChangedByUserId: row.statusChangedByUserId,
    statusChangedByUsername: row.statusChangedByUsername,
    statusChangedAt: row.statusChangedAt,
    statusReason: row.statusReason,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresNotificationRepository implements NotificationRepository {
  constructor(private readonly db: Db["db"]) {}

  async findById(id: string): Promise<Notification | null> {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    return rows[0] ? toNotification(rows[0]) : null;
  }

  async findByNumber(number: string): Promise<Notification | null> {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(eq(notifications.number, number))
      .limit(1);
    return rows[0] ? toNotification(rows[0]) : null;
  }

  async findActiveByTenantKindPeriod(
    tenantId: string,
    kind: NotificationKind,
    periodYear: number,
    periodMonth: number,
  ): Promise<Notification | null> {
    const rows = await this.db
      .select()
      .from(notifications)
      .where(
        and(
          eq(notifications.tenantId, tenantId),
          eq(notifications.kind, kind),
          eq(notifications.periodYear, periodYear),
          eq(notifications.periodMonth, periodMonth),
          ne(notifications.status, "anulada"),
        ),
      )
      .orderBy(desc(notifications.createdAt))
      .limit(1);
    return rows[0] ? toNotification(rows[0]) : null;
  }

  async create(input: CreateNotificationInput): Promise<Notification> {
    const rows = await this.db
      .insert(notifications)
      .values({
        number: input.number,
        tenantId: input.tenantId,
        kind: input.kind,
        issueDate: input.issueDate,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        currentRentAmount:
          input.currentRentAmount === null ||
          input.currentRentAmount === undefined
            ? null
            : String(input.currentRentAmount),
        newRentAmount:
          input.newRentAmount === null || input.newRentAmount === undefined
            ? null
            : String(input.newRentAmount),
        percent:
          input.percent === null || input.percent === undefined
            ? null
            : String(input.percent),
        effectiveDate: input.effectiveDate,
        contractDate: input.contractDate ?? null,
        letterCity: input.letterCity ?? null,
        subject: input.subject ?? null,
        bodyText: input.bodyText ?? null,
        chargeAmount:
          input.chargeAmount === null || input.chargeAmount === undefined
            ? null
            : String(input.chargeAmount),
        status: input.status ?? "emitida",
        filePath: input.filePath ?? null,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toNotification(rows[0]!);
  }

  async update(
    id: string,
    input: UpdateNotificationInput,
  ): Promise<Notification | null> {
    const rows = await this.db
      .update(notifications)
      .set({
        kind: input.kind,
        issueDate: input.issueDate,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        currentRentAmount:
          input.currentRentAmount === null
            ? null
            : String(input.currentRentAmount),
        newRentAmount:
          input.newRentAmount === null ? null : String(input.newRentAmount),
        percent: input.percent === null ? null : String(input.percent),
        effectiveDate: input.effectiveDate,
        contractDate: input.contractDate,
        letterCity: input.letterCity,
        subject: input.subject,
        bodyText: input.bodyText,
        chargeAmount:
          input.chargeAmount === null ? null : String(input.chargeAmount),
        status: input.status,
        ...(input.statusChangedByUserId !== undefined
          ? { statusChangedByUserId: input.statusChangedByUserId }
          : {}),
        ...(input.statusChangedByUsername !== undefined
          ? { statusChangedByUsername: input.statusChangedByUsername }
          : {}),
        ...(input.statusChangedAt !== undefined
          ? { statusChangedAt: input.statusChangedAt }
          : {}),
        ...(input.statusReason !== undefined
          ? { statusReason: input.statusReason }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(notifications.id, id))
      .returning();
    return rows[0] ? toNotification(rows[0]) : null;
  }

  async updateStatus(
    id: string,
    input: UpdateNotificationStatusInput,
  ): Promise<Notification | null> {
    const rows = await this.db
      .update(notifications)
      .set({
        status: input.status,
        statusChangedByUserId: input.statusChangedByUserId,
        statusChangedByUsername: input.statusChangedByUsername,
        statusChangedAt: input.statusChangedAt,
        statusReason: input.statusReason,
        updatedAt: new Date(),
      })
      .where(
        and(
          eq(notifications.id, id),
          eq(notifications.status, input.expectedStatus),
        ),
      )
      .returning();
    return rows[0] ? toNotification(rows[0]) : null;
  }

  async list(): Promise<Notification[]> {
    const rows = await this.db
      .select()
      .from(notifications)
      .orderBy(desc(notifications.issueDate), desc(notifications.createdAt));
    return rows.map(toNotification);
  }
}
