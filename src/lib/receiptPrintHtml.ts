import {
  printClosingBandHtml,
  printVerifyFooterCss,
} from "./printVerifyFooter";

export type ReceiptPrintLine = {
  concept: string;
  description: string;
  amountFormatted: string;
};

export type ReceiptPrintMetaLabels = {
  amountWords: string;
  payMethod: string;
  status: string;
  remaining: string;
  bankRef: string;
  notes: string;
  property: string;
  propertyPeriod: string;
  headingPayment: string;
};

export type ReceiptPrintModel = {
  logoSrc: string;
  receiptType: string;
  receiptNumber: string;
  issueDateDisplay: string;
  landlordName: string;
  landlordIdLabel: string;
  landlordIdNumber: string;
  landlordPhone: string;
  tenantName: string;
  apartment: string;
  address: string;
  periodLine: string;
  lines: ReceiptPrintLine[];
  totalFormatted: string;
  amountWords: string;
  payMethod: string;
  payStatus: string;
  bankRef: string;
  notes: string;
  /** Remaining balance for partial payments (shown under Estado). */
  remainingFormatted?: string;
  /** When false, only landlord signature line is printed (default). */
  includeTenantSignature?: boolean;
  documentKind?: "payment" | "deposit";
  legalText?: string;
  headingOverride?: string;
  metaLabels?: Partial<ReceiptPrintMetaLabels>;
  /** Data-URL QR linking to /v/:token (bottom-right; no caption on paper). */
  verifyQrDataUrl?: string;
};

/**
 * Letter 8.5×11 single-page receipt HTML, including only filled form fields.
 */
export function buildReceiptPrintHtml(model: ReceiptPrintModel): string {
  const lineRows = model.lines
    .map(
      (line) => `<tr>
      <td>${escapeHtml(line.concept)}</td>
      <td>${escapeHtml(line.description)}</td>
      <td>${escapeHtml(line.amountFormatted)}</td>
    </tr>`,
    )
    .join("");

  const logoSrc = model.logoSrc.trim();
  const logoBlock = logoSrc
    ? `<img class="logo" src="${escapeAttr(logoSrc)}" alt="Logo" />`
    : "";

  const labels: ReceiptPrintMetaLabels = {
    amountWords: model.metaLabels?.amountWords ?? "Cantidad en letras",
    payMethod: model.metaLabels?.payMethod ?? "Método de pago",
    status: model.metaLabels?.status ?? "Estado",
    remaining: model.metaLabels?.remaining ?? "Pendiente",
    bankRef: model.metaLabels?.bankRef ?? "Banco / referencia",
    notes: model.metaLabels?.notes ?? "Observaciones",
    property: model.metaLabels?.property ?? "Inmueble",
    propertyPeriod: model.metaLabels?.propertyPeriod ?? "Inmueble y período",
    headingPayment:
      model.metaLabels?.headingPayment ?? "Recibo de pago de {type}",
  };

  const amountWords = model.amountWords.trim();
  const wordsBlock = amountWords
    ? `<p class="words"><span>${escapeHtml(labels.amountWords)}</span>${escapeHtml(amountWords)}</p>`
    : "";

  const payMethod = model.payMethod.trim();
  const payStatus = model.payStatus.trim();
  const bankRef = model.bankRef.trim();
  const notes = model.notes.trim();
  const metaParts: string[] = [];
  if (payMethod) {
    metaParts.push(
      `<div><dt>${escapeHtml(labels.payMethod)}</dt><dd>${escapeHtml(payMethod)}</dd></div>`,
    );
  }
  if (payStatus) {
    metaParts.push(
      `<div><dt>${escapeHtml(labels.status)}</dt><dd>${escapeHtml(payStatus)}</dd></div>`,
    );
  }
  const remainingFormatted = model.remainingFormatted?.trim() ?? "";
  if (remainingFormatted) {
    metaParts.push(
      `<div><dt>${escapeHtml(labels.remaining)}</dt><dd>${escapeHtml(remainingFormatted)}</dd></div>`,
    );
  }
  if (bankRef) {
    metaParts.push(
      `<div><dt>${escapeHtml(labels.bankRef)}</dt><dd>${escapeHtml(bankRef)}</dd></div>`,
    );
  }
  if (notes) {
    metaParts.push(
      `<div class="full"><dt>${escapeHtml(labels.notes)}</dt><dd>${escapeHtml(notes)}</dd></div>`,
    );
  }
  const metaBlock =
    metaParts.length > 0 ? `<dl>${metaParts.join("")}</dl>` : "";

  const heading =
    model.headingOverride ??
    escapeHtml(labels.headingPayment.replace("{type}", model.receiptType));

  const legalBlock = model.legalText
    ? `<p style="margin:0 0 8px">${escapeHtml(model.legalText)}</p>`
    : "";

  const isDeposit = model.documentKind === "deposit";
  const propertyBlock = isDeposit
    ? `<div class="box" style="margin-bottom:6px">
      <strong>${escapeHtml(labels.property)}</strong>
      ${escapeHtml(model.address)}
    </div>`
    : `<div class="box" style="margin-bottom:6px">
      <strong>${escapeHtml(labels.propertyPeriod)}</strong>
      ${escapeHtml(model.address)}<br/>
      ${escapeHtml(model.periodLine)}
    </div>`;

  return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8" />
<title>Recibo ${escapeHtml(model.receiptNumber)}</title>
<link rel="preconnect" href="https://fonts.googleapis.com" />
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
<link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Manrope:wght@400;600;700;800&display=swap" rel="stylesheet" />
<style>
  @page { size: 8.5in 11in; margin: 0.45in; }
  * { box-sizing: border-box; }
  html, body {
    margin: 0;
    padding: 0;
    background: #fff;
    color: #121c18;
    font-family: "Manrope", system-ui, sans-serif;
    font-size: 11pt;
    line-height: 1.35;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .sheet {
    width: 100%;
    max-width: 7.6in;
    margin: 0 auto;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .head {
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 14px;
    text-align: left;
    border-bottom: 2px solid #0b3d2e;
    padding-bottom: 12px;
    margin-bottom: 12px;
  }
  .logo {
    width: 78px;
    height: 78px;
    border-radius: 50%;
    object-fit: contain;
    background: #fff;
    border: 2px solid #c9a84c;
    flex-shrink: 0;
  }
  h1 {
    margin: 0;
    font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    font-weight: 600;
    font-size: 16pt;
    line-height: 1.15;
    letter-spacing: 0.03em;
    color: #0b3d2e;
    text-transform: uppercase;
  }
  .meta {
    display: flex;
    justify-content: space-between;
    margin-bottom: 12px;
    font-weight: 600;
    font-size: 11pt;
  }
  .grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px;
    margin-bottom: 10px;
  }
  .box {
    border: 1px solid #d5cdc0;
    border-radius: 8px;
    padding: 10px 12px;
    background: #fcfbf8;
    font-size: 10.5pt;
  }
  .box strong {
    display: block;
    margin-bottom: 4px;
    font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    font-weight: 600;
    font-size: 9pt;
    letter-spacing: 0.03em;
    text-transform: uppercase;
    color: #6b7a72;
  }
  table {
    width: 100%;
    border-collapse: collapse;
    margin-top: 6px;
    font-size: 10.5pt;
  }
  th {
    text-align: left;
    padding: 8px 4px;
    border-bottom: 1px solid #d5cdc0;
    font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    font-weight: 600;
    text-transform: uppercase;
    font-size: 9pt;
    color: #6b7a72;
  }
  td {
    padding: 8px 4px;
    border-bottom: 1px solid #d5cdc0;
    vertical-align: top;
  }
  th:last-child, td:last-child {
    text-align: right;
    white-space: nowrap;
  }
  .total td {
    border-bottom: 0;
    font-weight: 800;
    padding-top: 10px;
    font-size: 12pt;
    color: #0b3d2e;
  }
  .words {
    margin: 14px 0 12px;
    font-size: 10.5pt;
  }
  .words span {
    display: block;
    font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    font-weight: 600;
    font-size: 9pt;
    text-transform: uppercase;
    color: #6b7a72;
    margin-bottom: 3px;
  }
  dl {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 10px 16px;
    margin: 0;
    padding: 10px 12px;
    border: 1px solid #d5cdc0;
    border-radius: 8px;
    background: #fcfbf8;
  }
  dt {
    margin: 0;
    font-family: "Cormorant Garamond", Georgia, "Times New Roman", serif;
    font-weight: 600;
    font-size: 8.5pt;
    text-transform: uppercase;
    color: #6b7a72;
  }
  dd {
    margin: 2px 0 0;
    font-weight: 600;
    font-size: 10.5pt;
    line-height: 1.3;
  }
  .full { grid-column: 1 / -1; }
  .signs {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 28px;
    margin-top: 36px;
    padding-top: 8px;
    text-align: center;
    font-size: 10pt;
    color: #5a675f;
    font-weight: 600;
  }
  .signs.signs--single {
    grid-template-columns: minmax(0, 280px);
    justify-content: center;
  }
  .signs > div {
    display: flex;
    min-height: 56px;
    flex-direction: column;
    justify-content: flex-end;
  }
  .signs .line {
    width: 100%;
    border-top: 1px solid #8f9a94;
    margin: 0 0 6px;
  }
  ${printVerifyFooterCss()}
  @media print {
    html, body { width: 8.5in; }
    .sheet { page-break-after: avoid; page-break-inside: avoid; }
  }
</style>
</head>
<body>
  <div class="sheet">
    <div class="head">
      ${logoBlock}
      <h1>${heading}</h1>
    </div>
    <div class="meta">
      <div><strong>No.</strong> ${escapeHtml(model.receiptNumber)}</div>
      <div><strong>Fecha:</strong> ${escapeHtml(model.issueDateDisplay)}</div>
    </div>
    <div class="grid">
      <div class="box">
        <strong>Arrendador</strong>
        ${escapeHtml(model.landlordName)}<br/>
        ${escapeHtml(model.landlordIdLabel)}: ${escapeHtml(model.landlordIdNumber)}<br/>
        Tel: ${escapeHtml(model.landlordPhone)}
      </div>
      <div class="box">
        <strong>Inquilino</strong>
        ${escapeHtml(model.tenantName)}<br/>
        Apt ${escapeHtml(model.apartment)} · Cédula: N/A
      </div>
    </div>
    ${propertyBlock}
    ${legalBlock}
    <table>
      <thead>
        <tr><th>Concepto</th><th>Descripción</th><th>Monto</th></tr>
      </thead>
      <tbody>
        ${lineRows}
        <tr class="total">
          <td colspan="2">TOTAL RECIBIDO</td>
          <td>${escapeHtml(model.totalFormatted)}</td>
        </tr>
      </tbody>
    </table>
    ${wordsBlock}
    ${metaBlock}
    ${printClosingBandHtml(
      `<div class="signs${model.includeTenantSignature ? "" : " signs--single"}">
      <div><div class="line"></div>Firma propietario</div>
      ${
        model.includeTenantSignature
          ? `<div><div class="line"></div>Firma inquilino</div>`
          : ""
      }
    </div>`,
      model.verifyQrDataUrl,
    )}
  </div>
</body>
</html>`;
}

/**
 * Build printable amount lines from form money fields.
 */
export function buildReceiptLines(input: {
  monthLabel: string;
  year: number;
  rent: number;
  maintenance: number;
  services: number;
  discount: number;
  formatAmount: (n: number) => string;
  labels?: {
    rentConcept?: string;
    rentDesc?: string;
    maintConcept?: string;
    maintDesc?: string;
    servicesConcept?: string;
    servicesDesc?: string;
    discountConcept?: string;
    discountDesc?: string;
  };
}): ReceiptPrintLine[] {
  const month = input.monthLabel.toLowerCase();
  const year = String(input.year);
  const L = input.labels ?? {};
  const lines: ReceiptPrintLine[] = [];
  if (input.rent > 0) {
    lines.push({
      concept: L.rentConcept ?? "Pago de alquiler",
      description: (L.rentDesc ?? "Alquiler {month} {year}")
        .replace("{month}", month)
        .replace("{year}", year),
      amountFormatted: input.formatAmount(input.rent),
    });
  }
  if (input.maintenance > 0) {
    lines.push({
      concept: L.maintConcept ?? "Mantenimiento",
      description: (L.maintDesc ?? "Mantenimiento {month} {year}")
        .replace("{month}", month)
        .replace("{year}", year),
      amountFormatted: input.formatAmount(input.maintenance),
    });
  }
  if (input.services > 0) {
    lines.push({
      concept: L.servicesConcept ?? "Servicios / mora",
      description: (L.servicesDesc ?? "Servicios {month} {year}")
        .replace("{month}", month)
        .replace("{year}", year),
      amountFormatted: input.formatAmount(input.services),
    });
  }
  if (input.discount > 0) {
    lines.push({
      concept: L.discountConcept ?? "Descuento",
      description: (L.discountDesc ?? "Descuento {month} {year}")
        .replace("{month}", month)
        .replace("{year}", year),
      amountFormatted: `−${input.formatAmount(input.discount)}`,
    });
  }
  return lines;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function escapeAttr(value: string): string {
  return escapeHtml(value).replace(/'/g, "&#39;");
}
