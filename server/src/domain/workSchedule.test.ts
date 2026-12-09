import { describe, expect, it } from "vitest";
import { countWorkDaysInRange } from "./workSchedule.js";

describe("work schedule vacation days", () => {
  it("counts only Mon–Fri for mon_fri schedule", () => {
    // 2026-12-09 (Wed) → 2026-12-31 (Thu)
    // Calendar = 23; weekends excluded → 17 workdays
    expect(countWorkDaysInRange("2026-12-09", "2026-12-31", "mon_fri")).toBe(
      17,
    );
  });

  it("counts Mon–Sat for mon_sat schedule", () => {
    // Same range: only Sundays out → 20 workdays
    expect(countWorkDaysInRange("2026-12-09", "2026-12-31", "mon_sat")).toBe(
      20,
    );
  });

  it("counts every day for all_week", () => {
    expect(countWorkDaysInRange("2026-12-09", "2026-12-31", "all_week")).toBe(
      23,
    );
  });

  it("single non-work day returns 0", () => {
    // 2026-12-13 is Sunday
    expect(countWorkDaysInRange("2026-12-13", "2026-12-13", "mon_fri")).toBe(0);
  });
});
