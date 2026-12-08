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
