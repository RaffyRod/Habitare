import { describe, expect, it } from "vitest";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
} from "./periodRange";

describe("availablePeriods", () => {
  it("only includes months from tenant start through now", () => {
    const started = new Date(2026, 9, 15); // Oct 2026
    const now = new Date(2026, 11, 5); // Dec 2026
    expect(availablePeriods(started, now)).toEqual([
      { year: 2026, monthIndex: 9 },
      { year: 2026, monthIndex: 10 },
      { year: 2026, monthIndex: 11 },
    ]);
  });

  it("does not include months before tenant existed", () => {
    const started = new Date(2026, 10, 1); // Nov 2026
    const now = new Date(2026, 11, 1);
    const years = availableYears(availablePeriods(started, now));
    expect(years).not.toContain(2025);
    expect(availableMonthsForYear(availablePeriods(started, now), 2026)).toEqual([
      10, 11,
    ]);
  });

  it("clamps invalid selection to latest allowed period", () => {
    const periods = availablePeriods(
      new Date(2026, 10, 1),
      new Date(2026, 11, 1),
    );
    expect(clampPeriod(periods, 2024, 0)).toEqual({
      year: 2026,
      monthIndex: 11,
    });
  });

  it("stops periods at baja date (inactiveFrom)", () => {
    const started = new Date(2026, 0, 1); // Jan 2026
    const now = new Date(2026, 11, 5); // Dec 2026
    const periods = availablePeriods(started, now, "2026-06-01");
    expect(periods.at(-1)).toEqual({ year: 2026, monthIndex: 4 }); // May
    expect(periods.some((p) => p.monthIndex >= 5 && p.year === 2026)).toBe(
      false,
    );
  });
});
