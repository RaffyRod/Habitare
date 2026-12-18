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
    expect(html).toContain('"Manrope"');
    expect(html).toContain('"Cormorant Garamond"');
    expect(html).not.toContain("Segoe UI");
    expect(html).not.toContain("min-height: 9.6in");
    expect(html).not.toContain("margin-top: auto");
  });

  it("places a bottom-right verify QR without caption text", () => {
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
      periodLine: "Noviembre",
      lines: [
        {
          concept: "Pago de alquiler",
          description: "Alquiler",
          amountFormatted: "RD$ 10,000",
        },
      ],
      totalFormatted: "RD$ 10,000",
      amountWords: "Diez mil",
      payMethod: "Efectivo",
      payStatus: "Pagado",
      bankRef: "",
      notes: "",
      verifyQrDataUrl: "data:image/png;base64,qrxx",
    });

    expect(html).toContain("verify-qr-foot");
    expect(html).toContain('src="data:image/png;base64,qrxx"');
    expect(html).not.toContain("VERACIDAD HABITARE");
    expect(html).not.toContain("Escanea el QR");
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
    expect(html).toContain("Firma propietario");
    expect(html).not.toContain("Firma inquilino");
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

    expect(html).toContain("Firma propietario");
    expect(html).toContain("Firma inquilino");
    expect(html).toContain('class="signs"');
    expect(html).not.toContain('class="signs signs--single"');
  });

  it("shows received amount and pending balance for partial payments", () => {
    const html = buildReceiptPrintHtml({
      logoSrc: "data:image/png;base64,logo",
      receiptType: "Alquiler",
      receiptNumber: "MR/A-3A/0022026",
      issueDateDisplay: "10/12/2026",
      landlordName: "Mariel",
      landlordIdLabel: "Cédula",
      landlordIdNumber: "001",
      landlordPhone: "809",
      tenantName: "Roberto",
      apartment: "3A",
      address: "Apt 3A",
      periodLine: "Del 01/11/2026 al 30/11/2026 · Noviembre",
      lines: [
        {
          concept: "Abono parcial",
          description: "Alquiler noviembre 2026",
          amountFormatted: "RD$ 6,000.00",
        },
      ],
      totalFormatted: "RD$ 6,000.00",
      amountWords: "Seis mil pesos dominicanos con 00/100",
      payMethod: "Transferencia bancaria",
      payStatus: "Parcial",
      bankRef: "",
      notes: "",
      remainingFormatted: "RD$ 4,000.00",
    });

    expect(html).toContain("TOTAL RECIBIDO");
    expect(html).toContain("RD$ 6,000.00");
    expect(html).toContain("Pendiente");
    expect(html).toContain("RD$ 4,000.00");
    expect(html).toContain("Parcial");
    expect(html).toContain("Abono parcial");
  });

  it("renders deposit receipt heading, legal text and omits period block", () => {
    const html = buildReceiptPrintHtml({
      logoSrc: "data:image/png;base64,logo",
      receiptType: "Depósito",
      receiptNumber: "MR/0022026",
      issueDateDisplay: "07/12/2026",
      landlordName: "Mariel",
      landlordIdLabel: "Cédula",
      landlordIdNumber: "001",
      landlordPhone: "809",
      tenantName: "Frank Encarnacion Pérez",
      apartment: "1A",
      address: "Apt 1A",
      periodLine: "",
      lines: [
        {
          concept: "Valor depósito 1",
          description: "Depósito en garantía",
          amountFormatted: "RD$ 10,000",
        },
        {
          concept: "Valor depósito 2",
          description: "Depósito en garantía",
          amountFormatted: "RD$ 10,000",
        },
      ],
      totalFormatted: "RD$ 20,000",
      amountWords: "Veinte mil",
      payMethod: "Efectivo",
      payStatus: "Pagado",
      bankRef: "",
      notes: "2 depósitos en garantía",
      includeTenantSignature: true,
      documentKind: "deposit",
      headingOverride: "RECIBO DE RECEPCIÓN DE DEPÓSITOS EN GARANTÍA",
      legalText:
        "Se hace constar que se ha recibido de Frank Encarnacion Pérez, la suma total que se detalla a continuación, en concepto de 2 depósitos en garantía, entregados a Mariel Moreta (arrendador / administración).",
    });

    expect(html).toContain("RECIBO DE RECEPCIÓN DE DEPÓSITOS EN GARANTÍA");
    expect(html).toContain("depósitos en garantía");
    expect(html).toContain("Valor depósito 1");
    expect(html).toContain("Valor depósito 2");
    expect(html).toContain("Firma inquilino");
    expect(html).toContain("<strong>Inmueble</strong>");
    expect(html).toContain("Apt 1A");
    expect(html).not.toContain("Inmueble y período");
    expect(html).not.toContain("min-height: 9.6in");
    expect(html).not.toContain("margin-top: auto");
  });
});
