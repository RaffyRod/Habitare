export type TenantRentRate = {
  id: string;
  tenantId: string;
  amount: number;
  /** ISO date YYYY-MM-DD when this rate starts applying to cobros. */
  effectiveFrom: string;
  createdAt: Date;
  createdByUserId: string | null;
};

/**
 * Normalize DB/driver date values to YYYY-MM-DD for safe lexicographic compares.
 */
export function isoDateOnly(value: string | Date | null | undefined): string {
  if (value == null) return "";
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return "";
    return value.toISOString().slice(0, 10);
  }
  const raw = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}/.test(raw)) return raw.slice(0, 10);
  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) return parsed.toISOString().slice(0, 10);
  return raw;
}

export type CreateTenantRentRateInput = {
  tenantId: string;
  amount: number;
  effectiveFrom: string;
  createdByUserId?: string | null;
};

export interface TenantRentRateRepository {
  listByTenantId(tenantId: string): Promise<TenantRentRate[]>;
  listByTenantIds(tenantIds: string[]): Promise<TenantRentRate[]>;
  create(input: CreateTenantRentRateInput): Promise<TenantRentRate>;
  /** Same-day re-import / correct latest rate without a new effectiveFrom. */
  updateAmount(id: string, amount: number): Promise<TenantRentRate | null>;
}

/**
 * Latest rate whose effectiveFrom is on or before the cobro/due date.
 */
export function rentAmountOnDueDate(
  rates: Pick<TenantRentRate, "amount" | "effectiveFrom">[],
  dueIso: string,
  fallback: number,
): number {
  const due = isoDateOnly(dueIso);
  let bestAmount = fallback;
  let bestFrom = "";
  for (const rate of rates) {
    const from = isoDateOnly(rate.effectiveFrom);
    if (from <= due && from >= bestFrom) {
      bestAmount = rate.amount;
      bestFrom = from;
    }
  }
  return bestAmount;
}

/** Calendar due date for a billing period (1–12 month). */
export function dueDateForBillingMonth(
  year: number,
  month: number,
  paymentDay: number,
): string {
  const daysInMonth = new Date(year, month, 0).getDate();
  const day = Math.min(Math.max(1, paymentDay || 1), daysInMonth);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}
