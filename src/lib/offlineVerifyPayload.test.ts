import { describe, expect, it } from "vitest";
import {
  buildOfflineVerifyHtml,
  buildOfflineVerifyPayload,
  buildOfflineVerifyQrContent,
} from "./offlineVerifyPayload";

const sample = {
  docKind: "receipt",
  docNumber: "MR/Z-QA1/0012026",
  companyName: "Moreta Reyes",
  generatedAt: "2026-12-18T13:41:08.000Z",
  printedByDisplay: "Mariel Moreta",
  printedByUsername: "admin",
  periodLabel: "Noviembre 2026",
  apartment: "Z-QA1",
  amountFormatted: "RD$ 7,777.00",
  payStatus: "Pagado",
  token: "kag3ppd3",
  fingerprint: "a3f9c2",
};

describe("offline verify QR payload", () => {
  it("builds plain text without http links", () => {
    const text = buildOfflineVerifyPayload(sample);
    expect(text).toContain("Moreta Reyes");
    expect(text).toContain("Mariel Moreta (@admin)");
    expect(text).toContain("RD$ 7,777.00 · Pagado");
    expect(text).not.toContain("http://");
    expect(text).not.toContain("data:text/html");
  });

  it("keeps an HTML card helper for in-app previews", () => {
    const html = buildOfflineVerifyHtml(sample);
    expect(html).toContain("Válido");
    expect(html).toContain("Moreta Reyes");
  });

  it("prefers plain text for QR content when HTML data-URI is oversized", () => {
    const qr = buildOfflineVerifyQrContent(sample);
    // Current card size may exceed QR capacity → plain text is the reliable path.
    expect(qr.includes("Habitare")).toBe(true);
    expect(qr.includes("Moreta Reyes")).toBe(true);
  });
});
