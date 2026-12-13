import fs from "fs";
import os from "os";
import path from "path";
import { afterEach, describe, expect, it } from "vitest";
import {
  ExpedienteFileStore,
  sanitizeFileName,
} from "./ExpedienteFileStore.js";

describe("ExpedienteFileStore", () => {
  let root = "";

  afterEach(() => {
    if (root && fs.existsSync(root)) {
      fs.rmSync(root, { recursive: true, force: true });
    }
  });

  it("sanitizes path separators and long names", () => {
    expect(sanitizeFileName("../../etc/passwd")).toBe(".._.._etc_passwd");
    const long = `${"a".repeat(250)}.pdf`;
    expect(sanitizeFileName(long).endsWith(".pdf")).toBe(true);
    expect(sanitizeFileName(long).length).toBeLessThanOrEqual(200);
  });

  it("writes reads and deletes under tenant folder", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "habitare-exp-"));
    const store = new ExpedienteFileStore(root);
    store.ensureRoot();
    const relative = store.write(
      "tenant-1",
      "doc-1",
      "contrato 2026.pdf",
      Buffer.from("%PDF-1.4"),
    );
    expect(relative).toBe("tenant-1/doc-1__contrato_2026.pdf");
    const buf = store.read(relative);
    expect(buf?.toString("utf8")).toBe("%PDF-1.4");
    expect(store.delete(relative)).toBe(true);
    expect(store.read(relative)).toBeNull();
  });

  it("restores a relative path and clears the store", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "habitare-exp-"));
    const store = new ExpedienteFileStore(root);
    expect(
      store.writeAtRelativePath("t1/doc__a.pdf", Buffer.from("%PDF-restore")),
    ).toBe(true);
    expect(store.read("t1/doc__a.pdf")?.toString("utf8")).toBe("%PDF-restore");
    store.clearAll();
    expect(store.read("t1/doc__a.pdf")).toBeNull();
  });

  it("rejects oversize restore writes", () => {
    root = fs.mkdtempSync(path.join(os.tmpdir(), "habitare-exp-"));
    const store = new ExpedienteFileStore(root);
    const huge = Buffer.alloc(ExpedienteFileStore.maxBytes + 1, 1);
    expect(store.writeAtRelativePath("t1/doc__big.pdf", huge)).toBe(false);
  });
});
