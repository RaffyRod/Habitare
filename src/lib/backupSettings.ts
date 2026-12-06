export const BACKUP_SETTINGS_KEY = "habitare-backup-settings";
export const AUTO_BACKUP_LAST_RUN_KEY = "habitare-auto-backup-last-run";
export const LAST_BACKUP_KEY = "habitare-last-backup";

export type BackupSettings = {
  enabled: boolean;
  /** JS `Date#getDay()` — 0 Sunday … 6 Saturday */
  dayOfWeek: number;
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
  dayOfWeek: 5,
  time: "08:00",
};

/**
 * Load persisted automatic backup schedule.
 */
export function loadBackupSettings(): BackupSettings {
  const raw = localStorage.getItem(BACKUP_SETTINGS_KEY);
  if (!raw) return { ...DEFAULT_BACKUP_SETTINGS };
  const parsed = JSON.parse(raw) as Partial<BackupSettings>;
  const dayOfWeek =
    typeof parsed.dayOfWeek === "number" &&
    parsed.dayOfWeek >= 0 &&
    parsed.dayOfWeek <= 6
      ? parsed.dayOfWeek
      : DEFAULT_BACKUP_SETTINGS.dayOfWeek;
  const time =
    typeof parsed.time === "string" && /^\d{2}:\d{2}$/.test(parsed.time)
      ? parsed.time
      : DEFAULT_BACKUP_SETTINGS.time;
  return {
    enabled: parsed.enabled !== false,
    dayOfWeek,
    time,
  };
}

/**
 * Persist automatic backup schedule.
 */
export function saveBackupSettings(settings: BackupSettings): void {
  localStorage.setItem(BACKUP_SETTINGS_KEY, JSON.stringify(settings));
}

/**
 * Whether the weekly local backup should run at `now`.
 */
export function shouldRunAutoBackup(
  now: Date,
  settings: BackupSettings,
  lastAutoRunIso: string | null,
): boolean {
  if (!settings.enabled) return false;
  if (now.getDay() !== settings.dayOfWeek) return false;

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
