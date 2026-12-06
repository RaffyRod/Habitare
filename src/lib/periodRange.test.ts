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
  it("includes historic months within lookback, not only tenant start", () => {
    const started = new Date(2026, 11, 1); // Dec 2026 (fresh import)
    const now = new Date(2026, 11, 5);
    const periods = availablePeriods(started, now, null, 1);
    expect(periods[0]).toEqual({ year: 2025, monthIndex: 11 });
    expect(periods.at(-1)).toEqual({ year: 2026, monthIndex: 11 });
    expect(availableYears(periods)).toContain(2025);
    expect(availableMonthsForYear(periods, 2026)).toContain(0);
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
