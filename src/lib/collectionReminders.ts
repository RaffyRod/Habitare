import { shouldSendReminderToday } from "./paymentDay";
import type { TenantDto } from "../types/tenant";

export const REMINDERS_ENABLED_KEY = "habitare-collection-reminders";
export const REMINDERS_STATE_KEY = "habitare-collection-reminder-state";
/** @deprecated kept for migration cleanup */
export const REMINDERS_DISMISSED_KEY = "habitare-collection-dismissed";

export const COLLECTION_START_HOUR = 8;
export const COLLECTION_REPEAT_HOURS = 2;

export type ReminderEntry = {
  day: string;
  status: "open" | "snoozed" | "done";
  snoozeUntil?: string;
  lastChimeAt?: string;
};

export type ReminderStateMap = Record<string, ReminderEntry>;

/**
 * Whether in-app collection tray reminders are enabled (default on).
 */
export function loadRemindersEnabled(): boolean {
  const raw = localStorage.getItem(REMINDERS_ENABLED_KEY);
  if (raw === null) return true;
  return raw === "1";
}

export function saveRemindersEnabled(on: boolean): void {
  localStorage.setItem(REMINDERS_ENABLED_KEY, on ? "1" : "0");
}

export function todayKey(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function loadReminderState(): ReminderStateMap {
  const raw = localStorage.getItem(REMINDERS_STATE_KEY);
  if (!raw) return {};
  return JSON.parse(raw) as ReminderStateMap;
}

function saveReminderState(map: ReminderStateMap): void {
  localStorage.setItem(REMINDERS_STATE_KEY, JSON.stringify(map));
}

function entryForToday(
  map: ReminderStateMap,
  tenantId: string,
  now: Date,
): ReminderEntry | null {
  const entry = map[tenantId];
  if (!entry || entry.day !== todayKey(now)) return null;
  return entry;
}

/**
 * True once the clock has reached 8:00 AM on the payment day.
 */
export function isCollectionWindowOpen(now = new Date()): boolean {
  return (
    now.getHours() > COLLECTION_START_HOUR ||
    (now.getHours() === COLLECTION_START_HOUR && now.getMinutes() >= 0)
  );
}

/**
 * Next automatic nudge after `now` (8, 10, 12…), or null if none left today.
 */
export function nextAutomaticSlot(now = new Date()): Date | null {
  const start = new Date(now);
  start.setHours(COLLECTION_START_HOUR, 0, 0, 0);
  if (now < start) return start;

  const slot = new Date(now);
  const hour = now.getHours();
  const elapsed = hour - COLLECTION_START_HOUR;
  const nextHour =
    COLLECTION_START_HOUR +
    (Math.floor(elapsed / COLLECTION_REPEAT_HOURS) + 1) *
      COLLECTION_REPEAT_HOURS;

  if (nextHour >= 24) return null;
  slot.setHours(nextHour, 0, 0, 0);
  return slot;
}

/**
 * Current automatic slot start (floor to 8/10/12…).
 */
export function currentAutomaticSlot(now = new Date()): Date {
  const start = new Date(now);
  start.setHours(COLLECTION_START_HOUR, 0, 0, 0);
  if (now <= start) return start;

  const elapsed = now.getHours() - COLLECTION_START_HOUR;
  const slotHour =
    COLLECTION_START_HOUR +
    Math.floor(elapsed / COLLECTION_REPEAT_HOURS) * COLLECTION_REPEAT_HOURS;
  const slot = new Date(now);
  slot.setHours(Math.min(slotHour, 22), 0, 0, 0);
  return slot;
}

export function markReminderDone(tenantId: string, now = new Date()): void {
  const map = loadReminderState();
  map[tenantId] = { day: todayKey(now), status: "done" };
  saveReminderState(map);
}

export function snoozeReminderUntil(
  tenantId: string,
  until: Date,
  now = new Date(),
): void {
  const map = loadReminderState();
  map[tenantId] = {
    day: todayKey(now),
    status: "snoozed",
    snoozeUntil: until.toISOString(),
  };
  saveReminderState(map);
}

export function markReminderChimed(tenantId: string, now = new Date()): void {
  const map = loadReminderState();
  const prev = entryForToday(map, tenantId, now);
  map[tenantId] = {
    day: todayKey(now),
    status: prev?.status === "done" ? "done" : "open",
    snoozeUntil: undefined,
    lastChimeAt: now.toISOString(),
  };
  saveReminderState(map);
}

/**
 * Whether this tenant should show the tray right now.
 */
export function shouldShowCollectionTray(
  tenant: TenantDto,
  now = new Date(),
): boolean {
  if (!tenant.isActive) return false;
  if (!shouldSendReminderToday(tenant.paymentDay, now)) return false;
  if (!isCollectionWindowOpen(now)) return false;

  const entry = entryForToday(loadReminderState(), tenant.id, now);
  if (entry?.status === "done") return false;
  if (entry?.status === "snoozed" && entry.snoozeUntil) {
    return now.getTime() >= new Date(entry.snoozeUntil).getTime();
  }
  return true;
}

/**
 * Active tenants due for the collection tray at `now`.
 */
export function tenantsDueForCollection(
  tenants: TenantDto[],
  now = new Date(),
): TenantDto[] {
  return tenants.filter((t) => shouldShowCollectionTray(t, now));
}

/** @deprecated use markReminderDone */
export function dismissReminderForToday(
  tenantId: string,
  now = new Date(),
): void {
  markReminderDone(tenantId, now);
}

export function formatRentPlain(amount: number): string {
  return amount.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatSlotLabel(date: Date): string {
  return date.toLocaleTimeString("es-DO", {
    hour: "numeric",
    minute: "2-digit",
  });
}

/**
 * Preset snooze targets relative to now / clock.
 */
export function buildSnoozePresets(now = new Date()): Array<{
  id: string;
  label: string;
  hint?: string;
  until: Date;
}> {
  const inHours = (h: number) => {
    const d = new Date(now);
    d.setHours(d.getHours() + h, d.getMinutes(), 0, 0);
    return d;
  };
  const atHour = (hour24: number) => {
    const d = new Date(now);
    d.setHours(hour24, 0, 0, 0);
    if (d <= now) d.setDate(d.getDate() + 1);
    return d;
  };

  return [
    { id: "2h", label: "En 2 horas", hint: "+2:00", until: inHours(2) },
    { id: "4h", label: "En 4 horas", hint: "+4:00", until: inHours(4) },
    { id: "12", label: "A las 12:00 PM", hint: "mediodía", until: atHour(12) },
    { id: "14", label: "A las 2:00 PM", until: atHour(14) },
    { id: "16", label: "A las 4:00 PM", until: atHour(16) },
    { id: "18", label: "A las 6:00 PM", until: atHour(18) },
  ];
}
