export type YearMonth = {
  year: number;
  monthIndex: number;
};

const DEFAULT_LOOKBACK_YEARS = 5;

/**
 * Inclusive year/month options for receipts: last `lookbackYears` through
 * current month, capped by baja (`inactiveFrom`). Allows historic receipts
 * even when the tenant was imported recently.
 */
export function availablePeriods(
  _startedAt: Date,
  now: Date = new Date(),
  inactiveFrom?: Date | string | null,
  lookbackYears = DEFAULT_LOOKBACK_YEARS,
): YearMonth[] {
  const start = new Date(
    now.getFullYear() - lookbackYears,
    now.getMonth(),
    1,
  );
  let end = new Date(now.getFullYear(), now.getMonth(), 1);

  if (inactiveFrom) {
    const stop =
      typeof inactiveFrom === "string"
        ? new Date(`${inactiveFrom}T00:00:00`)
        : inactiveFrom;
    const lastAllowedDay = new Date(
      stop.getFullYear(),
      stop.getMonth(),
      stop.getDate() - 1,
    );
    const stopMonth = new Date(
      lastAllowedDay.getFullYear(),
      lastAllowedDay.getMonth(),
      1,
    );
    if (stopMonth < end) end = stopMonth;
  }

  if (start > end) return [];

  const periods: YearMonth[] = [];
  const cursor = new Date(start);
  while (cursor <= end) {
    periods.push({
      year: cursor.getFullYear(),
      monthIndex: cursor.getMonth(),
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }
  return periods;
}

export function availableYears(periods: YearMonth[]): number[] {
  return [...new Set(periods.map((p) => p.year))].sort((a, b) => a - b);
}

export function availableMonthsForYear(
  periods: YearMonth[],
  year: number,
): number[] {
  return periods.filter((p) => p.year === year).map((p) => p.monthIndex);
}

/** Keep selection inside allowed periods; prefer latest if invalid. */
export function clampPeriod(
  periods: YearMonth[],
  year: number,
  monthIndex: number,
): YearMonth {
  if (periods.length === 0) {
    const now = new Date();
    return { year: now.getFullYear(), monthIndex: now.getMonth() };
  }
  const match = periods.find(
    (p) => p.year === year && p.monthIndex === monthIndex,
  );
  if (match) return match;
  return periods[periods.length - 1]!;
}

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/** First/last day of month as YYYY-MM-DD. */
export function monthDateBounds(
  year: number,
  monthIndex: number,
): { from: string; to: string } {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  return {
    from: `${year}-${pad2(monthIndex + 1)}-01`,
    to: `${year}-${pad2(monthIndex + 1)}-${pad2(last)}`,
  };
}

/** Human label for a custom paid period. */
export function formatPeriodRange(from: string, to: string): string {
  if (!from.trim() || !to.trim()) return "—";
  const [fy, fm, fd] = from.split("-");
  const [ty, tm, td] = to.split("-");
  if (!fy || !fm || !fd || !ty || !tm || !td) return "—";
  return `Del ${fd}/${fm}/${fy} al ${td}/${tm}/${ty}`;
}
