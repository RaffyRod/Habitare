export type YearMonth = {
  year: number;
  monthIndex: number;
};

/**
 * Inclusive range of year/month from tenant start through `now`,
 * capped by baja (`inactiveFrom`): counting stops from that date.
 */
export function availablePeriods(
  startedAt: Date,
  now: Date = new Date(),
  inactiveFrom?: Date | string | null,
): YearMonth[] {
  const start = new Date(startedAt.getFullYear(), startedAt.getMonth(), 1);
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
