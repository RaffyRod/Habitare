import { and, desc, eq, gte, lt, sql } from "drizzle-orm";
import type {
  CreateLegalExpenseInput,
  LegalExpense,
  LegalExpenseRepository,
  ListLegalExpensesFilter,
  UpdateLegalExpenseInput,
} from "../../domain/legalExpense.js";
import type { Db } from "./client.js";
import { legalExpenses } from "./schema.js";

function toExpense(row: typeof legalExpenses.$inferSelect): LegalExpense {
  return {
    id: row.id,
    tenantId: row.tenantId,
    kind: row.kind,
    detail: row.detail,
    notes: row.notes,
    amount: Number(row.amount),
    expenseDate: row.expenseDate,
    status: row.status,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresLegalExpenseRepository implements LegalExpenseRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(input: CreateLegalExpenseInput): Promise<LegalExpense> {
    const rows = await this.db
      .insert(legalExpenses)
      .values({
        tenantId: input.tenantId,
        kind: input.kind,
        detail: input.detail,
        notes: input.notes ?? null,
        amount: String(input.amount),
        expenseDate: input.expenseDate,
        status: input.status ?? "abierto",
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toExpense(rows[0]!);
  }

  async update(
    id: string,
    input: UpdateLegalExpenseInput,
  ): Promise<LegalExpense | null> {
    const patch: Partial<typeof legalExpenses.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.tenantId !== undefined) patch.tenantId = input.tenantId;
    if (input.kind !== undefined) patch.kind = input.kind;
    if (input.detail !== undefined) patch.detail = input.detail;
    if (input.notes !== undefined) patch.notes = input.notes;
    if (input.amount !== undefined) patch.amount = String(input.amount);
    if (input.expenseDate !== undefined) patch.expenseDate = input.expenseDate;
    if (input.status !== undefined) patch.status = input.status;

    const rows = await this.db
      .update(legalExpenses)
      .set(patch)
      .where(eq(legalExpenses.id, id))
      .returning();
    return rows[0] ? toExpense(rows[0]) : null;
  }

  async findById(id: string): Promise<LegalExpense | null> {
    const rows = await this.db
      .select()
      .from(legalExpenses)
      .where(eq(legalExpenses.id, id))
      .limit(1);
    return rows[0] ? toExpense(rows[0]) : null;
  }

  async list(filter: ListLegalExpensesFilter = {}): Promise<LegalExpense[]> {
    const limit = Math.min(Math.max(filter.limit ?? 200, 1), 5000);
    const conditions = [];
    if (filter.tenantId) {
      conditions.push(eq(legalExpenses.tenantId, filter.tenantId));
    }
    if (filter.status) {
      conditions.push(eq(legalExpenses.status, filter.status));
    }
    if (filter.kind) {
      conditions.push(eq(legalExpenses.kind, filter.kind));
    }
    if (filter.year) {
      const y = filter.year;
      if (filter.month) {
        const m = String(filter.month).padStart(2, "0");
        const start = `${y}-${m}-01`;
        const nextMonth = filter.month === 12 ? 1 : filter.month + 1;
        const nextYear = filter.month === 12 ? y + 1 : y;
        const end = `${nextYear}-${String(nextMonth).padStart(2, "0")}-01`;
        conditions.push(gte(legalExpenses.expenseDate, start));
        conditions.push(lt(legalExpenses.expenseDate, end));
      } else {
        conditions.push(
          sql`extract(year from ${legalExpenses.expenseDate}) = ${y}`,
        );
      }
    }

    const query = this.db.select().from(legalExpenses).$dynamic();
    const rows = await (
      conditions.length ? query.where(and(...conditions)) : query
    )
      .orderBy(desc(legalExpenses.expenseDate), desc(legalExpenses.createdAt))
      .limit(limit);
    return rows.map(toExpense);
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(legalExpenses)
      .where(eq(legalExpenses.id, id))
      .returning({ id: legalExpenses.id });
    return rows.length > 0;
  }
}
