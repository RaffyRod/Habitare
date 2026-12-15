import { describe, expect, it } from "vitest";
import {
  expectedRentPeriodCount,
  isPeriodOnOrAfterRentStart,
  isRentDueInMonth,
  parseRentRecurrence,
} from "./rentRecurrence";

describe("rentRecurrence", () => {
  it("defaults unknown values to monthly", () => {
    expect(parseRentRecurrence(undefined)).toBe("monthly");
    expect(parseRentRecurrence("annual")).toBe("annual");
  });

  it("monthly tenants are due every month after start", () => {
    expect(isRentDueInMonth({ rentRecurrence: "monthly" }, 3)).toBe(true);
    expect(isRentDueInMonth({}, 11)).toBe(true);
  });

  it("annual tenants are due only in billing month", () => {
    expect(
      isRentDueInMonth({ rentRecurrence: "annual", billingMonth: 6 }, 6),
    ).toBe(true);
    expect(
      isRentDueInMonth({ rentRecurrence: "annual", billingMonth: 6 }, 7),
    ).toBe(false);
  });

  it("skips periods before rentStartsOn", () => {
    const tenant = { rentStartsOn: "2026-03-15" };
    expect(isPeriodOnOrAfterRentStart(tenant, 2026, 2)).toBe(false);
    expect(isPeriodOnOrAfterRentStart(tenant, 2026, 3)).toBe(true);
    expect(isRentDueInMonth(tenant, 2, 2026)).toBe(false);
    expect(isRentDueInMonth(tenant, 3, 2026)).toBe(true);
  });

  it("counts monthly expected periods only after rent start", () => {
    const now = new Date(2026, 11, 10); // Dec
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "monthly",
        rentStartsOn: "2026-10-01",
        year: 2026,
        month: null,
        isActive: true,
        now,
      }),
    ).toBe(3); // Oct–Dec
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "monthly",
        rentStartsOn: "2026-10-01",
        year: 2026,
        month: 9,
        isActive: true,
        now,
      }),
    ).toBe(0);
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "monthly",
        rentStartsOn: "2026-10-01",
        year: 2026,
        month: 10,
        isActive: true,
        now,
      }),
    ).toBe(1);
  });

  it("without rentStartsOn floors at createdAt", () => {
    const now = new Date(2026, 5, 15);
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "monthly",
        createdAt: "2026-04-10T12:00:00.000Z",
        year: 2026,
        month: null,
        isActive: true,
        now,
      }),
    ).toBe(3); // Apr–Jun
  });

  it("without rentStartsOn or createdAt counts full in-scope months", () => {
    const now = new Date(2026, 5, 15);
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "monthly",
        year: 2026,
        month: null,
        isActive: true,
        now,
      }),
    ).toBe(6);
  });

  it("counts annual expected periods as 0 or 1 after start", () => {
    const now = new Date(2026, 5, 15); // June
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "annual",
        billingMonth: 6,
        rentStartsOn: "2026-01-01",
        year: 2026,
        month: 6,
        isActive: true,
        now,
      }),
    ).toBe(1);
    expect(
      expectedRentPeriodCount({
        rentRecurrence: "annual",
        billingMonth: 6,
        rentStartsOn: "2026-07-01",
        year: 2026,
        month: 6,
        isActive: true,
        now,
      }),
    ).toBe(0);
  });
});
