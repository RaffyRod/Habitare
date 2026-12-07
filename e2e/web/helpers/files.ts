import fs from "node:fs";
import os from "node:os";
import path from "node:path";

/**
 * Writes a temporary tenant-import JSON and returns its absolute path.
 */
export function writeTenantImportFixture(stamp = Date.now()): string {
  const filePath = path.join(os.tmpdir(), `habitare-e2e-import-${stamp}.json`);
  const payload = {
    tenants: [
      {
        section: "E",
        apartment: `I${String(stamp).slice(-3)}`,
        fullName: `E2E Import ${stamp}`,
        phone: "8095550101",
        rentAmount: 9500,
        paymentDay: 5,
        contractExpiresOn: "2027-06-15",
      },
    ],
  };
  fs.writeFileSync(filePath, JSON.stringify(payload, null, 2), "utf8");
  return filePath;
}

/**
 * Minimal invalid JSON that is not a tenant list nor a full backup.
 */
export function writeInvalidImportFixture(stamp = Date.now()): string {
  const filePath = path.join(
    os.tmpdir(),
    `habitare-e2e-bad-import-${stamp}.json`,
  );
  fs.writeFileSync(
    filePath,
    JSON.stringify({ foo: "bar", version: 1 }, null, 2),
    "utf8",
  );
  return filePath;
}
