import { describe, expect, it } from "vitest";
import {
  clampPaymentDay,
  isValidPaymentDay,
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
