/**
 * Shared authenticity QR for printed Habitare documents.
 * Sits bottom-right of the closing/signature band — not flush to the page edge.
 * No caption on paper; details live in the verify page behind the QR.
 */
export function printVerifyFooterCss(): string {
  return `
  .closing-band {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    gap: 16px;
    margin-top: 36px;
    page-break-inside: avoid;
    break-inside: avoid;
  }
  .closing-band .signs {
    margin-top: 0;
    flex: 1;
    min-width: 0;
  }
  .closing-band .sign-block {
    margin-top: 0;
    flex: 1;
    min-width: 0;
  }
  .verify-qr-foot {
    flex-shrink: 0;
    margin: 0 2px 2px 0;
    display: flex;
    justify-content: flex-end;
    align-items: flex-end;
  }
  .verify-qr-foot img {
    width: 96px;
    height: 96px;
    image-rendering: pixelated;
    border: 1px solid #d5cdc0;
    background: #fff;
  }
  `;
}

export function printVerifyFooterHtml(qrDataUrl: string | undefined): string {
  const src = qrDataUrl?.trim();
  if (!src) return "";
  const safe = src.replace(/"/g, "&quot;");
  return `<div class="verify-qr-foot"><img src="${safe}" alt="" width="96" height="96" /></div>`;
}

/**
 * Wraps signature markup + optional QR in one closing band.
 */
export function printClosingBandHtml(
  signatureHtml: string,
  qrDataUrl: string | undefined,
): string {
  const qr = printVerifyFooterHtml(qrDataUrl);
  if (!qr) return signatureHtml;
  return `<div class="closing-band">${signatureHtml}${qr}</div>`;
}
