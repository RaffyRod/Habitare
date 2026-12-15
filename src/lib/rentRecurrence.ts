/** How often rent is charged for a tenant. */
export type RentRecurrence = "monthly" | "annual";

export const RENT_RECURRENCE_VALUES = ["monthly", "annual"] as const;

export function parseRentRecurrence(
  raw: string | null | undefined,
): RentRecurrence {
  if (raw === "annual") return "annual";
  return "monthly";
}

export type YearMonth = { year: number; month: number };

/**
 * Parse YYYY-MM-DD (or ISO datetime) into calendar year/month.
 */
export function parseRentStartYearMonth(
  iso: string | null | undefined,
): YearMonth | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }
  return { year, month };
}

/**
 * Effective rent start: prefer rentStartsOn; else floor at createdAt (alta).
 * Matches CreateReceipt / GetGanancias so cobros and recibos share one gate.
 */
export function resolveRentStartYearMonth(tenant: {
  rentStartsOn?: string | null;
  createdAt?: string | Date | null;
}): YearMonth | null {
  const fromStart = parseRentStartYearMonth(tenant.rentStartsOn ?? null);
  if (fromStart) return fromStart;
  const created = tenant.createdAt;
  if (!created) return null;
  if (typeof created === "string") {
    return parseRentStartYearMonth(created.slice(0, 10));
  }
  return {
    year: created.getFullYear(),
    month: created.getMonth() + 1,
  };
}

/**
 * Whether period (year, month 1–12) is on/after the rent effective month.
 */
export function isPeriodOnOrAfterRentStart(
  tenant: {
    rentStartsOn?: string | null;
    createdAt?: string | Date | null;
  },
  periodYear: number,
  periodMonth: number,
): boolean {
  const start = resolveRentStartYearMonth(tenant);
  if (!start) return true;
  if (periodYear > start.year) return true;
  if (periodYear < start.year) return false;
  return periodMonth >= start.month;
}

/**
 * Whether this tenant owes rent for calendar period year/month.
 * Annual tenants only in their `billingMonth`; never before rentStartsOn.
 */
export function isRentDueInMonth(
  tenant: {
    rentRecurrence?: RentRecurrence | null;
    billingMonth?: number | null;
    rentStartsOn?: string | null;
    createdAt?: string | Date | null;
  },
  month: number,
  year?: number,
): boolean {
  if (year != null && !isPeriodOnOrAfterRentStart(tenant, year, month)) {
    return false;
  }
  const recurrence = parseRentRecurrence(tenant.rentRecurrence);
  if (recurrence !== "annual") return true;
  const billingMonth = Number(tenant.billingMonth);
  if (
    !Number.isInteger(billingMonth) ||
    billingMonth < 1 ||
    billingMonth > 12
  ) {
    return month === 1;
  }
  return billingMonth === month;
}

/**
 * Expected rent multiplier for ganancias / dashboard scope.
 * Monthly → months in scope after rent start; annual → 0 or 1.
 */
export function expectedRentPeriodCount(input: {
  rentRecurrence?: RentRecurrence | null;
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  createdAt?: string | Date | null;
  year: number;
  month: number | null;
  isActive: boolean;
  now?: Date;
}): number {
  if (!input.isActive) return 0;
  const now = input.now ?? new Date();
  const recurrence = parseRentRecurrence(input.rentRecurrence);
  const start = resolveRentStartYearMonth(input);

  if (recurrence === "annual") {
    const billingMonth = (() => {
      const n = Number(input.billingMonth);
      if (Number.isInteger(n) && n >= 1 && n <= 12) return n;
      return 1;
    })();
    if (!isPeriodOnOrAfterRentStart(input, input.year, billingMonth)) {
      return 0;
    }
    if (input.month != null) {
      return input.month === billingMonth ? 1 : 0;
    }
    const cy = now.getFullYear();
    const cm = now.getMonth() + 1;
    if (input.year < cy) return 1;
    if (input.year > cy) return 0;
    return billingMonth <= cm ? 1 : 0;
  }

  if (input.month != null) {
    return isPeriodOnOrAfterRentStart(input, input.year, input.month) ? 1 : 0;
  }

  const cy = now.getFullYear();
  const cm = now.getMonth() + 1;
  if (input.year > cy) return 0;

  let from = 1;
  let to = input.year < cy ? 12 : Math.min(12, Math.max(1, cm));
  if (start) {
    if (start.year > input.year) return 0;
    if (start.year === input.year) from = Math.max(from, start.month);
  }
  if (from > to) return 0;
  return to - from + 1;
}
