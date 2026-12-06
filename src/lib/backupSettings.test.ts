import { describe, expect, it } from "vitest";
import { shouldRunAutoBackup, type BackupSettings } from "./backupSettings";

const fridayMorning: BackupSettings = {
  enabled: true,
  dayOfWeek: 5,
  time: "08:00",
};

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

  it("skips when already ran for this week's slot", () => {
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
