import { asc, eq, inArray } from "drizzle-orm";
import type {
  CreateTenantRentRateInput,
  TenantRentRate,
  TenantRentRateRepository,
} from "../../domain/tenantRentRate.js";
import { isoDateOnly } from "../../domain/tenantRentRate.js";
import type { Db } from "./client.js";
import { tenantRentRates } from "./schema.js";

function toRate(row: typeof tenantRentRates.$inferSelect): TenantRentRate {
  return {
    id: row.id,
    tenantId: row.tenantId,
    amount: Number(row.amount),
    effectiveFrom: isoDateOnly(row.effectiveFrom),
    createdAt: row.createdAt,
    createdByUserId: row.createdByUserId ?? null,
  };
}

export class PostgresTenantRentRateRepository implements TenantRentRateRepository {
  constructor(private readonly db: Db["db"]) {}

  async listByTenantId(tenantId: string): Promise<TenantRentRate[]> {
    const rows = await this.db
      .select()
      .from(tenantRentRates)
      .where(eq(tenantRentRates.tenantId, tenantId))
      .orderBy(asc(tenantRentRates.effectiveFrom));
    return rows.map(toRate);
  }

  async listByTenantIds(tenantIds: string[]): Promise<TenantRentRate[]> {
    if (tenantIds.length === 0) return [];
    const rows = await this.db
      .select()
      .from(tenantRentRates)
      .where(inArray(tenantRentRates.tenantId, tenantIds))
      .orderBy(asc(tenantRentRates.effectiveFrom));
    return rows.map(toRate);
  }

  async create(input: CreateTenantRentRateInput): Promise<TenantRentRate> {
    const [row] = await this.db
      .insert(tenantRentRates)
      .values({
        tenantId: input.tenantId,
        amount: String(input.amount),
        effectiveFrom: input.effectiveFrom,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toRate(row);
  }

  async updateAmount(
    id: string,
    amount: number,
  ): Promise<TenantRentRate | null> {
    const [row] = await this.db
      .update(tenantRentRates)
      .set({ amount: String(amount) })
      .where(eq(tenantRentRates.id, id))
      .returning();
    return row ? toRate(row) : null;
  }
}
