export const BILLING_COLLECTION_MODE_KEY = "habitare-billing-collection-mode";

/** When rent for a calendar month is collected relative to that month. */
export type BillingCollectionMode = "same_month" | "next_month";

/**
 * Default: November rent is collected in December (mes siguiente).
 */
export const DEFAULT_BILLING_COLLECTION_MODE: BillingCollectionMode =
  "next_month";

export type BillingPeriod = {
  year: number;
  month: number; // 1–12
};

/**
 * Normalize / validate stored mode; unknown → default.
 */
export function parseBillingCollectionMode(
  raw: string | null | undefined,
): BillingCollectionMode {
  if (raw === "same_month" || raw === "next_month") return raw;
  return DEFAULT_BILLING_COLLECTION_MODE;
}

/**
 * Load billing collection mode (default: next_month).
 */
export function loadBillingCollectionMode(): BillingCollectionMode {
  if (typeof localStorage === "undefined") {
    return DEFAULT_BILLING_COLLECTION_MODE;
  }
  return parseBillingCollectionMode(
    localStorage.getItem(BILLING_COLLECTION_MODE_KEY),
  );
}

/**
 * Persist billing collection mode.
 */
export function saveBillingCollectionMode(mode: BillingCollectionMode): void {
  localStorage.setItem(
    BILLING_COLLECTION_MODE_KEY,
    parseBillingCollectionMode(mode),
  );
}

/**
 * Shift a year/month by `deltaMonths` (can be negative). Month is 1–12.
 */
export function shiftBillingPeriod(
  period: BillingPeriod,
  deltaMonths: number,
): BillingPeriod {
  const idx = period.year * 12 + (period.month - 1) + deltaMonths;
  const year = Math.floor(idx / 12);
  const month = (idx % 12) + 1;
  return { year, month };
}

/**
 * Default period the Dashboard (and related screens) should open on.
 * - same_month → calendar month
 * - next_month → previous calendar month (cobro del mes anterior)
 */
export function getDefaultBillingPeriod(
  now: Date = new Date(),
  mode: BillingCollectionMode = loadBillingCollectionMode(),
): BillingPeriod {
  const current: BillingPeriod = {
    year: now.getFullYear(),
    month: now.getMonth() + 1,
  };
  if (mode === "same_month") return current;
  return shiftBillingPeriod(current, -1);
}

/**
 * Month names for preview labels (1–12 → localized short/long via caller).
 */
export function billingPeriodKey(period: BillingPeriod): string {
  return `${period.year}-${String(period.month).padStart(2, "0")}`;
}
