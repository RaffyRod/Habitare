import { beforeEach, describe, expect, it } from "vitest";
import {
  BACKUP_SETTINGS_KEY,
  loadBackupSettings,
  normalizeDaysOfWeek,
  saveBackupSettings,
  shouldRunAutoBackup,
  type BackupSettings,
} from "./backupSettings";

const fridayMorning: BackupSettings = {
  enabled: true,
  daysOfWeek: [5],
  time: "08:00",
};

const multiDayMorning: BackupSettings = {
  enabled: true,
  daysOfWeek: [1, 3, 5],
  time: "08:00",
};

describe("normalizeDaysOfWeek", () => {
  it("dedupes and orders weekdays Mon→Sun", () => {
    expect(normalizeDaysOfWeek([5, 1, 5, 3])).toEqual([1, 3, 5]);
  });

  it("falls back to default when empty", () => {
    expect(normalizeDaysOfWeek([])).toEqual([5]);
  });
});

describe("loadBackupSettings / saveBackupSettings", () => {
  beforeEach(() => {
    localStorage.removeItem(BACKUP_SETTINGS_KEY);
  });

  it("migrates legacy dayOfWeek to daysOfWeek", () => {
    localStorage.setItem(
      BACKUP_SETTINGS_KEY,
      JSON.stringify({ enabled: true, dayOfWeek: 1, time: "09:30" }),
    );
    expect(loadBackupSettings()).toEqual({
      enabled: true,
      daysOfWeek: [1],
      time: "09:30",
    });
  });

  it("persists daysOfWeek without legacy dayOfWeek", () => {
    saveBackupSettings({
      enabled: true,
      daysOfWeek: [1, 5],
      time: "07:15",
    });
    const raw = JSON.parse(localStorage.getItem(BACKUP_SETTINGS_KEY) ?? "{}");
    expect(raw.daysOfWeek).toEqual([1, 5]);
    expect(raw.dayOfWeek).toBeUndefined();
    expect(loadBackupSettings().daysOfWeek).toEqual([1, 5]);
  });
});

describe("shouldRunAutoBackup", () => {
  it("runs on Friday at/after the scheduled time", () => {
    const now = new Date(2026, 11, 4, 8, 0, 0); // Friday
    expect(shouldRunAutoBackup(now, fridayMorning, null)).toBe(true);
  });

  it("does not run before the scheduled time", () => {
    const now = new Date(2026, 11, 4, 7, 59, 0);
    expect(shouldRunAutoBackup(now, fridayMorning, null)).toBe(false);
  });

  it("does not run on other weekdays", () => {
    const now = new Date(2026, 11, 3, 9, 0, 0); // Thursday
    expect(shouldRunAutoBackup(now, fridayMorning, null)).toBe(false);
  });

  it("runs on each selected weekday", () => {
    const monday = new Date(2026, 11, 7, 8, 0, 0); // Monday
    const wednesday = new Date(2026, 11, 9, 8, 0, 0); // Wednesday
    const thursday = new Date(2026, 11, 10, 8, 0, 0); // Thursday
    expect(shouldRunAutoBackup(monday, multiDayMorning, null)).toBe(true);
    expect(shouldRunAutoBackup(wednesday, multiDayMorning, null)).toBe(true);
    expect(shouldRunAutoBackup(thursday, multiDayMorning, null)).toBe(false);
  });

  it("allows a later selected day after an earlier run the same week", () => {
    const wednesday = new Date(2026, 11, 9, 8, 5, 0);
    const lastMonday = new Date(2026, 11, 7, 8, 1, 0).toISOString();
    expect(shouldRunAutoBackup(wednesday, multiDayMorning, lastMonday)).toBe(
      true,
    );
  });

  it("skips when already ran for today's slot", () => {
    const now = new Date(2026, 11, 4, 9, 0, 0);
    const last = new Date(2026, 11, 4, 8, 1, 0).toISOString();
    expect(shouldRunAutoBackup(now, fridayMorning, last)).toBe(false);
  });

  it("respects disabled setting", () => {
    const now = new Date(2026, 11, 4, 9, 0, 0);
    expect(
      shouldRunAutoBackup(now, { ...fridayMorning, enabled: false }, null),
    ).toBe(false);
  });
});
