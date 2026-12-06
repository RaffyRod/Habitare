import { describe, expect, it } from "vitest";
import { backupFileName, habitareBackupsDir } from "./backupPaths";

describe("backupPaths", () => {
  it("builds backups folder under Documents / Mis documentos", () => {
    expect(habitareBackupsDir("C:\\Users\\Raffy\\Documents")).toBe(
      "C:\\Users\\Raffy\\Documents\\Habitare\\backups",
    );
    expect(habitareBackupsDir("C:\\Users\\Raffy\\Mis documentos")).toBe(
      "C:\\Users\\Raffy\\Mis documentos\\Habitare\\backups",
    );
  });

  it("builds a dated backup file name", () => {
    const name = backupFileName(new Date("2026-12-06T12:00:00.000Z"));
    expect(name.startsWith("habitare-backup-2026-12-06")).toBe(true);
    expect(name.endsWith(".json")).toBe(true);
  });
});
