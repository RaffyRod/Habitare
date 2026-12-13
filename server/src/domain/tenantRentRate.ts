export type TenantRentRate = {
  id: string;
  tenantId: string;
  amount: number;
  /** ISO date YYYY-MM-DD when this rate starts applying to cobros. */
  effectiveFrom: string;
  createdAt: Date;
  createdByUserId: string | null;
};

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
  let bestAmount = fallback;
  let bestFrom = "";
  for (const rate of rates) {
    if (rate.effectiveFrom <= dueIso && rate.effectiveFrom >= bestFrom) {
      bestAmount = rate.amount;
      bestFrom = rate.effectiveFrom;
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
