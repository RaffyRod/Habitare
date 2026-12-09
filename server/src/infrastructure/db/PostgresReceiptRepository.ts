import { and, asc, count, desc, eq, ne } from "drizzle-orm";
import type {
  CreateReceiptInput,
  Receipt,
  ReceiptPeriod,
  ReceiptRepository,
  UpdateReceiptInput,
} from "../../domain/receipt.js";
import type { Db } from "./client.js";
import { receipts } from "./schema.js";

function toReceipt(row: typeof receipts.$inferSelect): Receipt {
  return {
    id: row.id,
    number: row.number,
    tenantId: row.tenantId,
    type: row.type,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    amount: Number(row.amount),
    status: row.status,
    filePath: row.filePath,
    isHistoric: row.isHistoric,
    details: (row.details as Record<string, unknown> | null) ?? null,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
  };
}

export class PostgresReceiptRepository implements ReceiptRepository {
  constructor(private readonly db: Db["db"]) {}

  async countByTenantId(tenantId: string): Promise<number> {
    const rows = await this.db
      .select({ value: count() })
      .from(receipts)
      .where(eq(receipts.tenantId, tenantId));
    return Number(rows[0]?.value ?? 0);
  }

  async findById(id: string): Promise<Receipt | null> {
    const rows = await this.db
      .select()
      .from(receipts)
      .where(eq(receipts.id, id))
      .limit(1);
    return rows[0] ? toReceipt(rows[0]) : null;
  }

  async findByNumber(number: string): Promise<Receipt | null> {
    const rows = await this.db
      .select()
      .from(receipts)
      .where(eq(receipts.number, number))
      .limit(1);
    return rows[0] ? toReceipt(rows[0]) : null;
  }

  async findByTenantAndNumber(
    tenantId: string,
    number: string,
  ): Promise<Receipt | null> {
    const rows = await this.db
      .select()
      .from(receipts)
      .where(and(eq(receipts.tenantId, tenantId), eq(receipts.number, number)))
      .limit(1);
    return rows[0] ? toReceipt(rows[0]) : null;
  }

  async findByTenantPeriod(
    tenantId: string,
    periodYear: number,
    periodMonth: number,
    type: Receipt["type"],
  ): Promise<Receipt | null> {
    const rows = await this.db
      .select()
      .from(receipts)
      .where(
        and(
          eq(receipts.tenantId, tenantId),
          eq(receipts.periodYear, periodYear),
          eq(receipts.periodMonth, periodMonth),
          eq(receipts.type, type),
          ne(receipts.status, "anulado"),
        ),
      )
      .limit(1);
    return rows[0] ? toReceipt(rows[0]) : null;
  }

  async create(input: CreateReceiptInput): Promise<Receipt> {
    const rows = await this.db
      .insert(receipts)
      .values({
        number: input.number,
        tenantId: input.tenantId,
        type: input.type,
        issueDate: input.issueDate,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        amount: String(input.amount),
        status: input.status,
        filePath: input.filePath ?? null,
        isHistoric: input.isHistoric ?? false,
        details: input.details ?? null,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toReceipt(rows[0]!);
  }

  async update(id: string, input: UpdateReceiptInput): Promise<Receipt | null> {
    const rows = await this.db
      .update(receipts)
      .set({
        type: input.type,
        issueDate: input.issueDate,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        amount: String(input.amount),
        status: input.status,
        isHistoric: input.isHistoric,
        ...(input.details !== undefined ? { details: input.details } : {}),
      })
      .where(eq(receipts.id, id))
      .returning();
    return rows[0] ? toReceipt(rows[0]) : null;
  }

  async list(): Promise<Receipt[]> {
    const rows = await this.db
      .select()
      .from(receipts)
      .orderBy(asc(receipts.createdAt));
    return rows.map(toReceipt);
  }

  async listPeriods(): Promise<ReceiptPeriod[]> {
    const rows = await this.db
      .selectDistinct({
        year: receipts.periodYear,
        month: receipts.periodMonth,
      })
      .from(receipts)
      .orderBy(desc(receipts.periodYear), desc(receipts.periodMonth));
    return rows.map((row) => ({ year: row.year, month: row.month }));
  }
}
