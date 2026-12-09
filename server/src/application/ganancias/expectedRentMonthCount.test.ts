import { describe, expect, it } from "vitest";
import { expectedRentMonthCount } from "./GetGanancias.js";

describe("expectedRentMonthCount", () => {
  it("returns 0 for inactive tenants", () => {
    expect(expectedRentMonthCount(2026, null, false)).toBe(0);
    expect(expectedRentMonthCount(2026, 11, false)).toBe(0);
  });

  it("returns 1 in month mode for active tenants", () => {
    expect(expectedRentMonthCount(2026, 11, true)).toBe(1);
  });

  it("uses elapsed months for the current year", () => {
    const now = new Date(2026, 11, 9);
    expect(expectedRentMonthCount(2026, null, true, now)).toBe(12);
    expect(expectedRentMonthCount(2026, null, true, new Date(2026, 2, 1))).toBe(
      3,
    );
  });

  it("uses 12 months for past years and 0 for future years", () => {
    const now = new Date(2026, 5, 1);
    expect(expectedRentMonthCount(2025, null, true, now)).toBe(12);
    expect(expectedRentMonthCount(2027, null, true, now)).toBe(0);
  });
});
