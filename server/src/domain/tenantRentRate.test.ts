import { describe, expect, it } from "vitest";
import {
  dueDateForBillingMonth,
  isoDateOnly,
  rentAmountOnDueDate,
} from "./tenantRentRate.js";

describe("isoDateOnly", () => {
  it("keeps YYYY-MM-DD strings", () => {
    expect(isoDateOnly("2027-02-14")).toBe("2027-02-14");
    expect(isoDateOnly("2027-02-14T12:00:00.000Z")).toBe("2027-02-14");
  });

  it("normalizes Date instances", () => {
    expect(isoDateOnly(new Date(Date.UTC(2026, 0, 5)))).toBe("2026-01-05");
  });
});

describe("rentAmountOnDueDate", () => {
  const rates = [
    { amount: 10_000, effectiveFrom: "2025-11-01" },
    { amount: 10_500, effectiveFrom: "2026-03-01" },
    { amount: 11_000, effectiveFrom: "2026-07-01" },
  ];

  it("uses fallback when no rate applies yet", () => {
    expect(rentAmountOnDueDate(rates, "2025-10-05", 9_000)).toBe(9_000);
  });

  it("picks the latest rate on or before the due date", () => {
    expect(rentAmountOnDueDate(rates, "2025-11-01", 0)).toBe(10_000);
    expect(rentAmountOnDueDate(rates, "2026-02-28", 0)).toBe(10_000);
    expect(rentAmountOnDueDate(rates, "2026-03-01", 0)).toBe(10_500);
    expect(rentAmountOnDueDate(rates, "2026-06-30", 0)).toBe(10_500);
    expect(rentAmountOnDueDate(rates, "2026-07-05", 0)).toBe(11_000);
    expect(rentAmountOnDueDate(rates, "2027-01-01", 0)).toBe(11_000);
  });

  it("keeps past amounts after a later increase (no rewrite)", () => {
    expect(rentAmountOnDueDate(rates, "2026-01-05", 0)).toBe(10_000);
    expect(rentAmountOnDueDate(rates, "2026-04-05", 0)).toBe(10_500);
  });

  it("handles empty rates with fallback", () => {
    expect(rentAmountOnDueDate([], "2026-01-01", 8_500)).toBe(8_500);
  });

  it("handles unsorted rates", () => {
    const shuffled = [
      { amount: 11_000, effectiveFrom: "2026-07-01" },
      { amount: 10_000, effectiveFrom: "2025-11-01" },
      { amount: 10_500, effectiveFrom: "2026-03-01" },
    ];
    expect(rentAmountOnDueDate(shuffled, "2026-04-01", 0)).toBe(10_500);
  });
});

describe("dueDateForBillingMonth", () => {
  it("clamps payment day to days in month", () => {
    expect(dueDateForBillingMonth(2026, 2, 31)).toBe("2026-02-28");
    expect(dueDateForBillingMonth(2024, 2, 31)).toBe("2024-02-29");
    expect(dueDateForBillingMonth(2026, 4, 31)).toBe("2026-04-30");
  });

  it("clamps invalid payment day to 1", () => {
    expect(dueDateForBillingMonth(2026, 3, 0)).toBe("2026-03-01");
    expect(dueDateForBillingMonth(2026, 3, -3)).toBe("2026-03-01");
  });

  it("formats padded month and day", () => {
    expect(dueDateForBillingMonth(2026, 1, 5)).toBe("2026-01-05");
    expect(dueDateForBillingMonth(2026, 12, 10)).toBe("2026-12-10");
  });
});
