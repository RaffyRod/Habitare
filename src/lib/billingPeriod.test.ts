import { afterEach, describe, expect, it } from "vitest";
import {
  BILLING_COLLECTION_MODE_KEY,
  DEFAULT_BILLING_COLLECTION_MODE,
  getDefaultBillingPeriod,
  loadBillingCollectionMode,
  parseBillingCollectionMode,
  saveBillingCollectionMode,
  shiftBillingPeriod,
} from "./billingPeriod";

describe("billingPeriod", () => {
  afterEach(() => {
    localStorage.removeItem(BILLING_COLLECTION_MODE_KEY);
  });

  it("defaults to next_month when nothing is stored", () => {
    expect(DEFAULT_BILLING_COLLECTION_MODE).toBe("next_month");
    expect(loadBillingCollectionMode()).toBe("next_month");
    expect(parseBillingCollectionMode(null)).toBe("next_month");
    expect(parseBillingCollectionMode("garbage")).toBe("next_month");
  });

  it("persists and loads both modes", () => {
    saveBillingCollectionMode("same_month");
    expect(loadBillingCollectionMode()).toBe("same_month");
    saveBillingCollectionMode("next_month");
    expect(loadBillingCollectionMode()).toBe("next_month");
  });

  it("same_month default period is the calendar month", () => {
    const now = new Date(2026, 11, 9); // Dec 9
    expect(getDefaultBillingPeriod(now, "same_month")).toEqual({
      year: 2026,
      month: 12,
    });
  });

  it("next_month default period is the previous calendar month", () => {
    const now = new Date(2026, 11, 9); // Dec 9
    expect(getDefaultBillingPeriod(now, "next_month")).toEqual({
      year: 2026,
      month: 11,
    });
  });

  it("next_month rolls year back in January", () => {
    const now = new Date(2026, 0, 15); // Jan 15
    expect(getDefaultBillingPeriod(now, "next_month")).toEqual({
      year: 2025,
      month: 12,
    });
  });

  it("shiftBillingPeriod handles positive and negative deltas", () => {
    expect(shiftBillingPeriod({ year: 2026, month: 1 }, -1)).toEqual({
      year: 2025,
      month: 12,
    });
    expect(shiftBillingPeriod({ year: 2025, month: 12 }, 1)).toEqual({
      year: 2026,
      month: 1,
    });
  });
});
