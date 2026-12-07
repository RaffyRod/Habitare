import { describe, expect, it } from "vitest";
import { buildReceiptLines, buildReceiptPrintHtml } from "./receiptPrintHtml";

describe("buildReceiptLines", () => {
  it("includes alquiler plus optional maintenance, services and discount", () => {
    const lines = buildReceiptLines({
      monthLabel: "Noviembre",
      year: 2026,
      rent: 10000,
      maintenance: 500,
      services: 200,
      discount: 100,
      formatAmount: (n) => `RD$ ${n}`,
    });

    expect(lines).toHaveLength(4);
    expect(lines[0]?.concept).toBe("Pago de alquiler");
    expect(lines[1]?.concept).toBe("Mantenimiento");
    expect(lines[2]?.concept).toBe("Servicios / mora");
    expect(lines[3]?.amountFormatted).toContain("−");
  });

  it("omits money lines when amount is zero", () => {
    const lines = buildReceiptLines({
      monthLabel: "Noviembre",
      year: 2026,
      rent: 10000,
      maintenance: 0,
      services: 0,
      discount: 0,
      formatAmount: (n) => `RD$ ${n}`,
    });

    expect(lines).toHaveLength(1);
    expect(lines[0]?.concept).toBe("Pago de alquiler");
  });
});

describe("buildReceiptPrintHtml", () => {
  it("targets letter size and keeps content in one sheet", () => {
    const html = buildReceiptPrintHtml({
      logoSrc: "data:image/png;base64,xx",
      receiptType: "Alquiler",
      receiptNumber: "MR/0012026",
      issueDateDisplay: "02/12/2026",
      landlordName: "Mariel",
      landlordIdLabel: "Cédula",
      landlordIdNumber: "001",
      landlordPhone: "809",
      tenantName: "Frank",
      apartment: "1A",
      address: "Apt 1A",
      periodLine: "Del 01/11/2026 al 30/11/2026 · Noviembre",
      lines: [
        {
          concept: "Pago de alquiler",
          description: "Alquiler noviembre 2026",
          amountFormatted: "RD$ 10,000",
        },
        {
          concept: "Mantenimiento",
          description: "Mantenimiento noviembre 2026",
          amountFormatted: "RD$ 500",
        },
      ],
      totalFormatted: "RD$ 10,500",
      amountWords: "Diez mil quinientos",
      payMethod: "Transferencia bancaria",
      payStatus: "Pagado",
      bankRef: "Popular 123",
      notes: "Pago al dia",
    });

    expect(html).toContain("size: 8.5in 11in");
    expect(html).toContain("Mantenimiento");
    expect(html).toContain("Popular 123");
    expect(html).toContain('src="data:image/png;base64,xx"');
    expect(html).toContain("page-break-inside: avoid");
  });

  it("omits empty optional fields from printed receipt", () => {
    const html = buildReceiptPrintHtml({
      logoSrc: "data:image/png;base64,logo",
      receiptType: "Alquiler",
      receiptNumber: "MR/0012026",
      issueDateDisplay: "02/12/2026",
      landlordName: "Mariel",
      landlordIdLabel: "Cédula",
      landlordIdNumber: "001",
      landlordPhone: "809",
      tenantName: "Frank",
      apartment: "1A",
      address: "Apt 1A",
      periodLine: "Del 01/11/2026 al 30/11/2026 · Noviembre",
      lines: [
        {
          concept: "Pago de alquiler",
          description: "Alquiler noviembre 2026",
          amountFormatted: "RD$ 10,000",
        },
      ],
      totalFormatted: "RD$ 10,000",
      amountWords: "",
      payMethod: "Transferencia bancaria",
      payStatus: "Pagado",
      bankRef: "   ",
      notes: "",
    });

    expect(html).toContain("Pago de alquiler");
    expect(html).not.toContain("Banco / referencia");
    expect(html).not.toContain("Observaciones");
    expect(html).not.toContain("Cantidad en letras");
    expect(html).toContain("Método de pago");
    expect(html).toContain("Firma del Arrendador");
    expect(html).not.toContain("Firma del Arrendatario");
    expect(html).toContain('class="signs signs--single"');
  });

  it("includes tenant signature line when opted in", () => {
    const html = buildReceiptPrintHtml({
      logoSrc: "data:image/png;base64,logo",
      receiptType: "Alquiler",
      receiptNumber: "MR/0012026",
      issueDateDisplay: "02/12/2026",
      landlordName: "Mariel",
      landlordIdLabel: "Cédula",
      landlordIdNumber: "001",
      landlordPhone: "809",
      tenantName: "Frank",
      apartment: "1A",
      address: "Apt 1A",
      periodLine: "Del 01/11/2026 al 30/11/2026 · Noviembre",
      lines: [
        {
          concept: "Pago de alquiler",
          description: "Alquiler noviembre 2026",
          amountFormatted: "RD$ 10,000",
        },
      ],
      totalFormatted: "RD$ 10,000",
      amountWords: "",
      payMethod: "Efectivo",
      payStatus: "Pagado",
      bankRef: "",
      notes: "",
      includeTenantSignature: true,
    });

    expect(html).toContain("Firma del Arrendador");
    expect(html).toContain("Firma del Arrendatario");
    expect(html).toContain('class="signs"');
    expect(html).not.toContain('class="signs signs--single"');
  });
});
