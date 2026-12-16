import { describe, expect, it, beforeEach } from "vitest";
import {
  REMINDERS_STATE_KEY,
  REMINDER_START_HOUR_KEY,
  isCollectionWindowOpen,
  loadReminderStartHour,
  markReminderDone,
  nextAutomaticSlot,
  saveReminderStartHour,
  shouldShowCollectionTray,
  snoozeReminderUntil,
  tenantsDueForCollection,
} from "./collectionReminders";
import type { TenantDto } from "../types/tenant";

function tenant(
  partial: Partial<TenantDto> & Pick<TenantDto, "id" | "paymentDay">,
): TenantDto {
  return {
    section: "A",
    apartment: "1A",
    fullName: "Test",
    phone: null,
    email: null,
    rentAmount: 10000,
    rentRecurrence: "monthly",
    billingMonth: null,
    rentStartsOn: "2026-01-01",
    contractExpiresOn: null,
    isActive: true,
    inactiveFrom: null,
    createdAt: "2026-01-01T00:00:00.000Z",
    updatedAt: "2026-01-01T00:00:00.000Z",
    ...partial,
  };
}

describe("collection tray schedule", () => {
  beforeEach(() => {
    localStorage.removeItem(REMINDERS_STATE_KEY);
    localStorage.removeItem(REMINDER_START_HOUR_KEY);
  });

  it("opens the collection window at 8:00 AM by default", () => {
    expect(isCollectionWindowOpen(new Date(2026, 11, 5, 7, 59), 8)).toBe(false);
    expect(isCollectionWindowOpen(new Date(2026, 11, 5, 8, 0), 8)).toBe(true);
  });

  it("respects a custom start hour from settings", () => {
    saveReminderStartHour(9);
    expect(loadReminderStartHour()).toBe(9);
    expect(isCollectionWindowOpen(new Date(2026, 11, 5, 8, 30))).toBe(false);
    expect(isCollectionWindowOpen(new Date(2026, 11, 5, 9, 0))).toBe(true);
  });

  it("computes the next 2-hour automatic slot", () => {
    const next = nextAutomaticSlot(new Date(2026, 11, 5, 8, 15), 8);
    expect(next?.getHours()).toBe(10);
    expect(next?.getMinutes()).toBe(0);
  });

  it("shows due tenants after 8:00 on payment day", () => {
    const now = new Date(2026, 11, 5, 9, 0, 0);
    const due = tenantsDueForCollection(
      [
        tenant({ id: "1", paymentDay: 5, fullName: "Due" }),
        tenant({ id: "2", paymentDay: 6, fullName: "Later" }),
        tenant({ id: "3", paymentDay: 5, isActive: false }),
      ],
      now,
      8,
    );
    expect(due.map((t) => t.id)).toEqual(["1"]);
  });

  it("hides tenants before 8:00 even on payment day", () => {
    const now = new Date(2026, 11, 5, 7, 30, 0);
    expect(
      shouldShowCollectionTray(tenant({ id: "1", paymentDay: 5 }), now, 8),
    ).toBe(false);
  });

  it("hides after Generar recibo (done)", () => {
    const now = new Date(2026, 11, 5, 10, 0, 0);
    markReminderDone("1", now);
    expect(
      shouldShowCollectionTray(tenant({ id: "1", paymentDay: 5 }), now),
    ).toBe(false);
  });

  it("hides tenants who already paid the collection period", () => {
    const now = new Date(2026, 11, 5, 10, 0, 0);
    expect(
      shouldShowCollectionTray(
        tenant({ id: "luis", paymentDay: 5 }),
        now,
        8,
        new Set(["luis"]),
      ),
    ).toBe(false);
    expect(
      tenantsDueForCollection(
        [tenant({ id: "luis", paymentDay: 5 })],
        now,
        8,
        new Set(["luis"]),
      ),
    ).toEqual([]);
  });

  it("hides while snoozed and returns after the chosen time", () => {
    const now = new Date(2026, 11, 5, 10, 0, 0);
    const until = new Date(2026, 11, 5, 14, 0, 0);
    snoozeReminderUntil("1", until, now);
    expect(
      shouldShowCollectionTray(tenant({ id: "1", paymentDay: 5 }), now),
    ).toBe(false);
    expect(
      shouldShowCollectionTray(
        tenant({ id: "1", paymentDay: 5 }),
        new Date(2026, 11, 5, 14, 0, 0),
      ),
    ).toBe(true);
  });
});
