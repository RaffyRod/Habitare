/**
 * Hook for basic ledger accounting: refresh Ganancias when money enters or leaves.
 */
export type AfterMoneyMove = (
  year: number,
  month: number,
) => void | Promise<void>;

/**
 * Fire-and-forget refresh; never fails the money write on ledger errors.
 */
export async function notifyMoneyMove(
  hook: AfterMoneyMove | null | undefined,
  year: number,
  month: number,
): Promise<void> {
  if (!hook) return;
  if (!Number.isFinite(year) || !Number.isFinite(month)) return;
  if (month < 1 || month > 12) return;
  try {
    await hook(year, month);
  } catch {
    // Ledger refresh must not roll back income/expense writes.
  }
}

/**
 * Refresh every calendar month from start through now (5-year lookback cap).
 * Used when hire/leave/salary/rent history can affect past Contabilidad periods.
 */
export async function notifyMoneyMoveRange(
  hook: AfterMoneyMove | null | undefined,
  startYear: number,
  startMonth: number,
  now = new Date(),
): Promise<void> {
  if (!hook) return;
  let y = Math.trunc(startYear);
  let m = Math.trunc(startMonth);
  if (!Number.isFinite(y) || !Number.isFinite(m) || m < 1 || m > 12) return;

  const earliestY = now.getFullYear() - 5;
  if (y < earliestY) {
    y = earliestY;
    m = 1;
  }

  const endY = now.getFullYear();
  const endM = now.getMonth() + 1;
  while (y < endY || (y === endY && m <= endM)) {
    await notifyMoneyMove(hook, y, m);
    m += 1;
    if (m > 12) {
      m = 1;
      y += 1;
    }
  }
}

/** Earliest YYYY-MM among ISO day strings; falls back to current month. */
export function earliestPeriodFromIsoDates(
  dates: Array<string | null | undefined>,
  now = new Date(),
): { year: number; month: number } {
  let year = now.getFullYear();
  let month = now.getMonth() + 1;
  for (const iso of dates) {
    if (!iso) continue;
    const p = periodFromIsoDate(iso);
    if (!p) continue;
    if (p.year < year || (p.year === year && p.month < month)) {
      year = p.year;
      month = p.month;
    }
  }
  return { year, month };
}

export function periodFromIsoDate(isoDate: string): {
  year: number;
  month: number;
} | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const year = Number(isoDate.slice(0, 4));
  const month = Number(isoDate.slice(5, 7));
  if (!Number.isFinite(year) || month < 1 || month > 12) return null;
  return { year, month };
}

/**
 * Month used for maintenance cost in the Ganancias ledger.
 */
export function maintenanceLedgerMonth(report: {
  periodMonth: number | null;
  performedOn: string;
}): number {
  if (
    report.periodMonth != null &&
    report.periodMonth >= 1 &&
    report.periodMonth <= 12
  ) {
    return report.periodMonth;
  }
  const fromDate = periodFromIsoDate(report.performedOn);
  return fromDate?.month ?? 1;
}
