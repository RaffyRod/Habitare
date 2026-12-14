export const BACKUP_SETTINGS_KEY = "habitare-backup-settings";
export const AUTO_BACKUP_LAST_RUN_KEY = "habitare-auto-backup-last-run";
export const LAST_BACKUP_KEY = "habitare-last-backup";

export type BackupSettings = {
  enabled: boolean;
  /** JS `Date#getDay()` values — 0 Sunday … 6 Saturday */
  daysOfWeek: number[];
  /** Local time `HH:mm` */
  time: string;
};

export const WEEKDAY_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: "Lunes" },
  { value: 2, label: "Martes" },
  { value: 3, label: "Miércoles" },
  { value: 4, label: "Jueves" },
  { value: 5, label: "Viernes" },
  { value: 6, label: "Sábado" },
  { value: 0, label: "Domingo" },
];

export const DEFAULT_BACKUP_SETTINGS: BackupSettings = {
  enabled: true,
  daysOfWeek: [5],
  time: "08:00",
};

/**
 * Normalize weekday list to unique 0–6 values (order follows WEEKDAY_OPTIONS).
 */
export function normalizeDaysOfWeek(days: unknown): number[] {
  const raw = Array.isArray(days)
    ? days
    : typeof days === "number"
      ? [days]
      : [];
  const set = new Set<number>();
  for (const d of raw) {
    if (typeof d === "number" && d >= 0 && d <= 6) set.add(d);
  }
  if (set.size === 0) return [...DEFAULT_BACKUP_SETTINGS.daysOfWeek];
  return WEEKDAY_OPTIONS.map((o) => o.value).filter((v) => set.has(v));
}

/**
 * Load persisted automatic backup schedule.
 * Migrates legacy `dayOfWeek: number` to `daysOfWeek: number[]`.
 */
export function loadBackupSettings(): BackupSettings {
  const raw = localStorage.getItem(BACKUP_SETTINGS_KEY);
  if (!raw)
    return {
      ...DEFAULT_BACKUP_SETTINGS,
      daysOfWeek: [...DEFAULT_BACKUP_SETTINGS.daysOfWeek],
    };
  const parsed = JSON.parse(raw) as Partial<BackupSettings> & {
    dayOfWeek?: number;
  };
  const daysSource =
    parsed.daysOfWeek ??
    (typeof parsed.dayOfWeek === "number" ? [parsed.dayOfWeek] : undefined);
  const time =
    typeof parsed.time === "string" && /^\d{2}:\d{2}$/.test(parsed.time)
      ? parsed.time
      : DEFAULT_BACKUP_SETTINGS.time;
  return {
    enabled: parsed.enabled !== false,
    daysOfWeek: normalizeDaysOfWeek(daysSource),
    time,
  };
}

/**
 * Persist automatic backup schedule.
 */
export function saveBackupSettings(settings: BackupSettings): void {
  localStorage.setItem(
    BACKUP_SETTINGS_KEY,
    JSON.stringify({
      enabled: settings.enabled,
      daysOfWeek: normalizeDaysOfWeek(settings.daysOfWeek),
      time: settings.time,
    }),
  );
}

/**
 * Whether the local backup should run at `now` for one of the selected weekdays.
 */
export function shouldRunAutoBackup(
  now: Date,
  settings: BackupSettings,
  lastAutoRunIso: string | null,
): boolean {
  if (!settings.enabled) return false;
  const days = normalizeDaysOfWeek(settings.daysOfWeek);
  if (!days.includes(now.getDay())) return false;

  const [hourRaw, minuteRaw] = settings.time.split(":");
  const hour = Number(hourRaw);
  const minute = Number(minuteRaw);
  if (!Number.isFinite(hour) || !Number.isFinite(minute)) return false;

  const scheduled = new Date(now);
  scheduled.setHours(hour, minute, 0, 0);
  if (now < scheduled) return false;

  if (lastAutoRunIso) {
    const last = new Date(lastAutoRunIso);
    if (!Number.isNaN(last.getTime()) && last >= scheduled) return false;
  }

  return true;
}
