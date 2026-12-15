import { describe, expect, it } from "vitest";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
  formatPeriodRange,
  monthDateBounds,
} from "./periodRange";

describe("availablePeriods", () => {
  it("floors periods at rent start (not lookback alone)", () => {
    const started = new Date(2026, 11, 1); // Dec 2026
    const now = new Date(2026, 11, 5);
    const periods = availablePeriods(started, now, null, 1);
    expect(periods[0]).toEqual({ year: 2026, monthIndex: 11 });
    expect(periods.at(-1)).toEqual({ year: 2026, monthIndex: 11 });
    expect(availableYears(periods)).toEqual([2026]);
    expect(availableMonthsForYear(periods, 2026)).toEqual([11]);
  });

  it("accepts ISO rentStartsOn strings", () => {
    const now = new Date(2026, 11, 15);
    const periods = availablePeriods("2026-11-01", now, null, 1);
    expect(periods[0]).toEqual({ year: 2026, monthIndex: 10 });
    expect(periods.at(-1)).toEqual({ year: 2026, monthIndex: 11 });
  });

  it("clamps invalid selection to latest allowed period", () => {
    const periods = availablePeriods(
      new Date(2026, 10, 1),
      new Date(2026, 11, 1),
      null,
      0,
    );
    expect(clampPeriod(periods, 2024, 0)).toEqual({
      year: 2026,
      monthIndex: 11,
    });
  });

  it("stops periods at baja date (inactiveFrom)", () => {
    const started = new Date(2026, 0, 1);
    const now = new Date(2026, 11, 5);
    const periods = availablePeriods(started, now, "2026-06-01", 1);
    expect(periods.at(-1)).toEqual({ year: 2026, monthIndex: 4 });
    expect(periods.some((p) => p.monthIndex >= 5 && p.year === 2026)).toBe(
      false,
    );
  });

  it("builds month bounds and labels", () => {
    expect(monthDateBounds(2026, 11)).toEqual({
      from: "2026-12-01",
      to: "2026-12-31",
    });
    expect(formatPeriodRange("2026-12-01", "2026-12-15")).toBe(
      "Del 01/12/2026 al 15/12/2026",
    );
    expect(formatPeriodRange("", "")).toBe("—");
  });
});
