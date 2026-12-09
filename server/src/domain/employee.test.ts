import { describe, expect, it } from "vitest";
import {
  employmentOverlapDaysInMonth,
  payFrequencyMonthFactor,
  salaryMonthProratedCents,
  salaryPeriodCents,
  salaryPeriodCentsForEmployee,
} from "./employee.js";

describe("employee payroll math", () => {
  it("maps frequency to month factor", () => {
    expect(payFrequencyMonthFactor("monthly")).toBe(1);
    expect(payFrequencyMonthFactor("biweekly")).toBe(2);
    expect(payFrequencyMonthFactor("weekly")).toBe(4);
  });

  it("monthlyizes salary for a Contabilidad month", () => {
    expect(salaryPeriodCents(18_000, "monthly", 1)).toBe(1_800_000);
    expect(salaryPeriodCents(25_000, "biweekly", 1)).toBe(5_000_000);
    expect(salaryPeriodCents(12_000, "weekly", 1)).toBe(4_800_000);
  });

  it("counts overlap days within a calendar month", () => {
    expect(employmentOverlapDaysInMonth("2026-03-01", null, 2026, 3)).toBe(31);
    expect(employmentOverlapDaysInMonth("2026-03-20", null, 2026, 3)).toBe(12);
    expect(
      employmentOverlapDaysInMonth("2026-03-01", "2026-03-10", 2026, 3),
    ).toBe(10);
    expect(employmentOverlapDaysInMonth("2026-04-01", null, 2026, 3)).toBe(0);
    expect(
      employmentOverlapDaysInMonth("2026-01-01", "2026-02-28", 2026, 3),
    ).toBe(0);
  });

  it("prorates salary by overlap days", () => {
    // Half of March (16 of 31) ≈ round(18000*16/31)
    expect(
      salaryMonthProratedCents(18_000, "monthly", "2026-03-16", null, 2026, 3),
    ).toBe(Math.round((1_800_000 * 16) / 31));
  });

  it("uses hire/leave across year months", () => {
    const cents = salaryPeriodCentsForEmployee(
      {
        salaryAmount: 10_000,
        payFrequency: "monthly",
        hiredOn: "2026-02-01",
        leftOn: "2026-03-31",
      },
      2026,
      null,
      3,
    );
    // Feb full + Mar full
    expect(cents).toBe(2_000_000);
  });
});
