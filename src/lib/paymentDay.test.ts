import { describe, expect, it } from "vitest";
import {
  clampPaymentDay,
  isPaymentDueWithinUpcomingDays,
  isValidPaymentDay,
  nextPaymentDateAfterToday,
  resolveReminderDate,
  shouldSendReminderToday,
} from "./paymentDay";

describe("payment day range 1–30", () => {
  it("accepts 1 and 30", () => {
    expect(isValidPaymentDay(1)).toBe(true);
    expect(isValidPaymentDay(30)).toBe(true);
  });

  it("rejects 0, 31 and fractions", () => {
    expect(isValidPaymentDay(0)).toBe(false);
    expect(isValidPaymentDay(31)).toBe(false);
    expect(isValidPaymentDay(5.5)).toBe(false);
  });

  it("clamps into range", () => {
    expect(clampPaymentDay(0)).toBe(1);
    expect(clampPaymentDay(45)).toBe(30);
    expect(clampPaymentDay(12.9)).toBe(12);
  });
});

describe("reminder calendar day (window starts later, e.g. 8:00 AM)", () => {
  it("builds midnight on the agreed day", () => {
    const date = resolveReminderDate(2026, 11, 5);
    expect(date.getFullYear()).toBe(2026);
    expect(date.getMonth()).toBe(11);
    expect(date.getDate()).toBe(5);
    expect(date.getHours()).toBe(0);
    expect(date.getMinutes()).toBe(0);
  });

  it("uses last day of month when day exceeds month length", () => {
    const feb = resolveReminderDate(2026, 1, 30);
    expect(feb.getMonth()).toBe(1);
    expect(feb.getDate()).toBe(28);
  });

  it("matches today for reminder send", () => {
    const now = new Date(2026, 11, 5, 15, 30);
    expect(shouldSendReminderToday(5, now)).toBe(true);
    expect(shouldSendReminderToday(6, now)).toBe(false);
  });
});

describe("upcoming payment window (excludes today)", () => {
  it("finds the next payment date after today", () => {
    const now = new Date(2026, 11, 5, 10, 0);
    const next = nextPaymentDateAfterToday(8, now);
    expect(next?.getFullYear()).toBe(2026);
    expect(next?.getMonth()).toBe(11);
    expect(next?.getDate()).toBe(8);
  });

  it("rolls to next month when the day already passed", () => {
    const now = new Date(2026, 11, 20, 10, 0);
    const next = nextPaymentDateAfterToday(5, now);
    expect(next?.getFullYear()).toBe(2027);
    expect(next?.getMonth()).toBe(0);
    expect(next?.getDate()).toBe(5);
  });

  it("includes days 1–15 and excludes today", () => {
    const now = new Date(2026, 11, 5, 10, 0);
    expect(isPaymentDueWithinUpcomingDays(5, 15, now)).toBe(false);
    expect(isPaymentDueWithinUpcomingDays(6, 15, now)).toBe(true);
    expect(isPaymentDueWithinUpcomingDays(20, 15, now)).toBe(true);
    expect(isPaymentDueWithinUpcomingDays(21, 15, now)).toBe(false);
  });
});
