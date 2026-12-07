import { describe, expect, it } from "vitest";
import { ValidationError } from "../../domain/errors.js";
import { parseHabitareBackupPayload } from "./RestoreDatabaseBackup.js";

describe("parseHabitareBackupPayload", () => {
  it("accepts habitare-backup-v1 shape", () => {
    const payload = parseHabitareBackupPayload({
      format: "habitare-backup-v1",
      exportedAt: "2026-12-06T00:00:00.000Z",
      counts: { tenants: 1 },
      tables: { tenants: [] },
    });
    expect(payload.format).toBe("habitare-backup-v1");
  });

  it("rejects tenant-only import JSON", () => {
    expect(() =>
      parseHabitareBackupPayload({
        tenants: [{ fullName: "A" }],
      }),
    ).toThrow(ValidationError);
  });
});
