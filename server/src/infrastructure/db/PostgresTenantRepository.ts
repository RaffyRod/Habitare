import { and, asc, eq } from "drizzle-orm";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type { Db } from "./client.js";
import { tenants } from "./schema.js";

function toTenant(row: typeof tenants.$inferSelect): Tenant {
  return {
    id: row.id,
    section: row.section,
    apartment: row.apartment,
    fullName: row.fullName,
    phone: row.phone,
    email: row.email ?? null,
    rentAmount: Number(row.rentAmount),
    paymentDay: row.paymentDay,
    rentRecurrence: row.rentRecurrence === "annual" ? "annual" : "monthly",
    billingMonth: row.billingMonth ?? null,
    rentStartsOn: row.rentStartsOn ?? null,
    contractExpiresOn: row.contractExpiresOn,
    isActive: row.isActive,
    inactiveFrom: row.inactiveFrom,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function normalizeBillingMonth(
  recurrence: "monthly" | "annual",
  billingMonth: number | null | undefined,
): number | null {
  if (recurrence !== "annual") return null;
  const n = Number(billingMonth);
  if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
  return 1;
}

export class PostgresTenantRepository implements TenantRepository {
  constructor(private readonly db: Db["db"]) {}

  async list(): Promise<Tenant[]> {
    const rows = await this.db
      .select()
      .from(tenants)
      .orderBy(asc(tenants.section), asc(tenants.apartment));
    return rows.map(toTenant);
  }

  async findById(id: string): Promise<Tenant | null> {
    const rows = await this.db
      .select()
      .from(tenants)
      .where(eq(tenants.id, id))
      .limit(1);
    return rows[0] ? toTenant(rows[0]) : null;
  }

  async findBySectionApartment(
    section: string,
    apartment: string,
  ): Promise<Tenant | null> {
    const rows = await this.db
      .select()
      .from(tenants)
      .where(
        and(eq(tenants.section, section), eq(tenants.apartment, apartment)),
      )
      .limit(1);
    return rows[0] ? toTenant(rows[0]) : null;
  }

  async create(input: CreateTenantInput): Promise<Tenant> {
    const rentRecurrence =
      input.rentRecurrence === "annual" ? "annual" : "monthly";
    const rows = await this.db
      .insert(tenants)
      .values({
        section: input.section,
        apartment: input.apartment,
        fullName: input.fullName,
        phone: input.phone ?? null,
        email: input.email ?? null,
        rentAmount: String(input.rentAmount),
        paymentDay: input.paymentDay,
        rentRecurrence,
        billingMonth: normalizeBillingMonth(rentRecurrence, input.billingMonth),
        rentStartsOn: input.rentStartsOn ?? null,
        contractExpiresOn: input.contractExpiresOn ?? null,
      })
      .returning();
    return toTenant(rows[0]!);
  }

  async update(
    id: string,
    input: Partial<CreateTenantInput>,
  ): Promise<Tenant | null> {
    const existing = await this.findById(id);
    if (!existing) return null;
    const rentRecurrence =
      input.rentRecurrence !== undefined
        ? input.rentRecurrence === "annual"
          ? "annual"
          : "monthly"
        : existing.rentRecurrence;
    const billingMonth =
      input.rentRecurrence !== undefined || input.billingMonth !== undefined
        ? normalizeBillingMonth(
            rentRecurrence,
            input.billingMonth !== undefined
              ? input.billingMonth
              : existing.billingMonth,
          )
        : undefined;
    const rows = await this.db
      .update(tenants)
      .set({
        ...(input.section !== undefined ? { section: input.section } : {}),
        ...(input.apartment !== undefined
          ? { apartment: input.apartment }
          : {}),
        ...(input.fullName !== undefined ? { fullName: input.fullName } : {}),
        ...(input.phone !== undefined ? { phone: input.phone } : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.rentAmount !== undefined
          ? { rentAmount: String(input.rentAmount) }
          : {}),
        ...(input.paymentDay !== undefined
          ? { paymentDay: input.paymentDay }
          : {}),
        ...(input.rentRecurrence !== undefined ? { rentRecurrence } : {}),
        ...(billingMonth !== undefined ? { billingMonth } : {}),
        ...(input.rentStartsOn !== undefined
          ? { rentStartsOn: input.rentStartsOn }
          : {}),
        ...(input.contractExpiresOn !== undefined
          ? { contractExpiresOn: input.contractExpiresOn }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, id))
      .returning();
    return rows[0] ? toTenant(rows[0]) : null;
  }

  async deactivate(
    id: string,
    input: DeactivateTenantInput,
  ): Promise<Tenant | null> {
    const rows = await this.db
      .update(tenants)
      .set({
        isActive: false,
        inactiveFrom: input.inactiveFrom,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, id))
      .returning();
    return rows[0] ? toTenant(rows[0]) : null;
  }

  async reactivate(id: string): Promise<Tenant | null> {
    const rows = await this.db
      .update(tenants)
      .set({
        isActive: true,
        inactiveFrom: null,
        updatedAt: new Date(),
      })
      .where(eq(tenants.id, id))
      .returning();
    return rows[0] ? toTenant(rows[0]) : null;
  }
}
