import type { TenantDto } from "../types/tenant";
import { shouldSendReminderToday } from "./paymentDay";
import { isRentDueInMonth } from "./rentRecurrence";

export const REMINDERS_ENABLED_KEY = "habitare-collection-reminders";
export const REMINDERS_STATE_KEY = "habitare-collection-reminder-state";
export const REMINDER_START_HOUR_KEY = "habitare-collection-reminder-hour";
/** @deprecated kept for migration cleanup */
export const REMINDERS_DISMISSED_KEY = "habitare-collection-dismissed";

/** Default start of the collection tray window (admin can change in Config). */
export const DEFAULT_COLLECTION_START_HOUR = 8;
/** @deprecated use DEFAULT_COLLECTION_START_HOUR or loadReminderStartHour() */
export const COLLECTION_START_HOUR = DEFAULT_COLLECTION_START_HOUR;
export const COLLECTION_REPEAT_HOURS = 2;
export const REMINDER_START_HOUR_MIN = 5;
export const REMINDER_START_HOUR_MAX = 12;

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

/**
 * Hour (0–23) when collection reminders begin on the payment day.
 * Default 8 AM; clamped to 5–12 for the admin selector.
 */
export function loadReminderStartHour(): number {
  if (typeof localStorage === "undefined") {
    return DEFAULT_COLLECTION_START_HOUR;
  }
  const raw = localStorage.getItem(REMINDER_START_HOUR_KEY);
  if (raw === null) return DEFAULT_COLLECTION_START_HOUR;
  const n = Number(raw);
  if (
    !Number.isInteger(n) ||
    n < REMINDER_START_HOUR_MIN ||
    n > REMINDER_START_HOUR_MAX
  ) {
    return DEFAULT_COLLECTION_START_HOUR;
  }
  return n;
}

export function saveReminderStartHour(hour: number): void {
  const clamped = Math.min(
    REMINDER_START_HOUR_MAX,
    Math.max(REMINDER_START_HOUR_MIN, Math.trunc(hour)),
  );
  localStorage.setItem(REMINDER_START_HOUR_KEY, String(clamped));
}

/**
 * Localized label for the configured start hour (e.g. 8:00 AM).
 */
export function formatReminderStartLabel(
  hour = loadReminderStartHour(),
  locale: "es" | "en" = "es",
): string {
  const d = new Date(2026, 0, 1, hour, 0, 0, 0);
  return d.toLocaleTimeString(locale === "en" ? "en-US" : "es-DO", {
    hour: "numeric",
    minute: "2-digit",
  });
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
 * True once the clock has reached the configured start hour on the payment day.
 */
export function isCollectionWindowOpen(
  now = new Date(),
  startHour = loadReminderStartHour(),
): boolean {
  return (
    now.getHours() > startHour ||
    (now.getHours() === startHour && now.getMinutes() >= 0)
  );
}

/**
 * Next automatic nudge after `now` (start, +2h, +4h…), or null if none left today.
 */
export function nextAutomaticSlot(
  now = new Date(),
  startHour = loadReminderStartHour(),
): Date | null {
  const start = new Date(now);
  start.setHours(startHour, 0, 0, 0);
  if (now < start) return start;

  const slot = new Date(now);
  const hour = now.getHours();
  const elapsed = hour - startHour;
  const nextHour =
    startHour +
    (Math.floor(elapsed / COLLECTION_REPEAT_HOURS) + 1) *
      COLLECTION_REPEAT_HOURS;

  if (nextHour >= 24) return null;
  slot.setHours(nextHour, 0, 0, 0);
  return slot;
}

/**
 * Current automatic slot start (floor to start/+2h/+4h…).
 */
export function currentAutomaticSlot(
  now = new Date(),
  startHour = loadReminderStartHour(),
): Date {
  const start = new Date(now);
  start.setHours(startHour, 0, 0, 0);
  if (now <= start) return start;

  const elapsed = now.getHours() - startHour;
  const slotHour =
    startHour +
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
 * Pass `fullyPaidIds` for tenants with pagado alquiler in the collection period
 * so paid accounts (e.g. Luis) drop off after the receipt is saved.
 */
export function shouldShowCollectionTray(
  tenant: TenantDto,
  now = new Date(),
  startHour = loadReminderStartHour(),
  fullyPaidIds?: ReadonlySet<string>,
): boolean {
  if (!tenant.isActive) return false;
  if (fullyPaidIds?.has(tenant.id)) return false;
  if (!isRentDueInMonth(tenant, now.getMonth() + 1, now.getFullYear())) {
    return false;
  }
  if (!shouldSendReminderToday(tenant.paymentDay, now)) return false;
  if (!isCollectionWindowOpen(now, startHour)) return false;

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
  startHour = loadReminderStartHour(),
  fullyPaidIds?: ReadonlySet<string>,
): TenantDto[] {
  return tenants.filter((t) =>
    shouldShowCollectionTray(t, now, startHour, fullyPaidIds),
  );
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
