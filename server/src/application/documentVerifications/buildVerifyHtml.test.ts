import { describe, expect, it } from "vitest";
import type { DocumentVerification } from "../../domain/documentVerification.js";
import { buildVerifyHtml } from "./buildVerifyHtml.js";

function sample(
  overrides: Partial<DocumentVerification> = {},
): DocumentVerification {
  return {
    id: "11111111-1111-1111-1111-111111111111",
    token: "k7m2p9xq",
    docKind: "receipt",
    docNumber: "MR/Z-QA1/0012026",
    entityId: null,
    companyName: "Moreta Reyes",
    periodLabel: "Noviembre 2026",
    apartment: "Z-QA1",
    amountFormatted: "RD$ 7,777.00",
    payStatus: "Pagado",
    generatedAt: new Date("2026-12-17T23:41:08-04:00"),
    printedAt: new Date("2026-12-17T23:41:12-04:00"),
    printedByUserId: null,
    printedByDisplay: "Mariel Moreta",
    printedByUsername: "admin",
    fingerprint: "a3f9c2",
    status: "valid",
    voidedAt: null,
    createdAt: new Date("2026-12-17T23:41:12-04:00"),
    ...overrides,
  };
}

describe("buildVerifyHtml", () => {
  it("renders the veracity card with company and printer", () => {
    const html = buildVerifyHtml(sample());
    expect(html).toContain("Documento válido");
    expect(html).toContain("Moreta Reyes");
    expect(html).toContain("Mariel Moreta");
    expect(html).toContain("@admin");
    expect(html).toContain("MR/Z-QA1/0012026");
    expect(html).toContain("a3f9c2");
    expect(html).toContain("k7m2p9xq");
  });

  it("shows voided state", () => {
    const html = buildVerifyHtml(
      sample({
        status: "voided",
        voidedAt: new Date("2026-12-18T10:00:00-04:00"),
      }),
    );
    expect(html).toContain("Anulado");
    expect(html).toContain("No es válido como comprobante");
  });
});
