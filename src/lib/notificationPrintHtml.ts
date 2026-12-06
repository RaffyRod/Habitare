import type { NotificationKind } from "./notificationTypes";

export type NotificationPrintInput = {
  kind: NotificationKind;
  logoSrc: string;
  siteName: string;
  tagline: string;
  landlordName: string;
  landlordIdLine: string | null;
  landlordAddress: string;
  landlordPhone: string;
  city: string;
  letterDateText: string;
  tenantName: string;
  unitAddress: string;
  contractDateText: string;
  /** Used when kind === aumento */
  percent: number;
  currentAmountText: string;
  newAmountText: string;
  effectiveDateText: string;
  /** Optional vacate-by date for desalojo (placeholder template). */
  vacateByDateText?: string;
};

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function sharedStyles(): string {
  return `
    @page { size: letter; margin: 12mm 14mm; }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      color: #141414;
      font-family: "Times New Roman", Times, serif;
      font-size: 11pt;
      line-height: 1.62;
      text-align: justify;
    }
    .letterhead {
      display: grid;
      grid-template-columns: 18mm 1fr;
      gap: 3mm;
      align-items: center;
      margin-bottom: 3mm;
      text-align: left;
    }
    .letterhead img {
      width: 18mm;
      height: 18mm;
      object-fit: contain;
      border-radius: 50%;
    }
    .site {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 14pt;
      font-weight: 700;
      margin: 0;
      line-height: 1.15;
    }
    .tag {
      margin-top: 2px;
      font-size: 8pt;
      letter-spacing: 0.04em;
      text-transform: uppercase;
      color: #5c6b64;
    }
    h1 {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 13.5pt;
      text-align: center;
      margin: 2mm 0 4mm;
      line-height: 1.25;
      font-weight: 700;
    }
    p { margin: 0 0 3.2mm; }
    .sign {
      margin-top: 8mm;
      width: 65mm;
      text-align: center;
      page-break-inside: avoid;
    }
    .sign-space {
      height: 18mm;
      border-bottom: 1px solid #222;
    }
    .sign-caption {
      margin-top: 2mm;
      font-size: 10.5pt;
      line-height: 1.35;
    }
    .closing { text-align: left; margin-top: 4mm; }
    .note {
      margin-top: 4mm;
      padding: 2mm 3mm;
      border: 1px dashed #999;
      font-size: 9.5pt;
      color: #555;
    }
  `;
}

function letterShell(
  input: NotificationPrintInput,
  title: string,
  bodyHtml: string,
): string {
  const idBlock = input.landlordIdLine
    ? `${esc(input.landlordIdLine)}<br />`
    : "";

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>${esc(title)}</title>
  <style>${sharedStyles()}</style>
</head>
<body>
  <header class="letterhead">
    <img src="${esc(input.logoSrc)}" alt="" />
    <div>
      <p class="site">${esc(input.siteName)}</p>
      <div class="tag">${esc(input.tagline)}</div>
    </div>
  </header>

  <h1>${title}</h1>

  <p>
    ${esc(input.landlordName)}<br />
    ${idBlock}
    Domicilio: ${esc(input.landlordAddress)}<br />
    Teléfono: ${esc(input.landlordPhone)}
  </p>

  <p>
    <strong>ACTO DE NOTIFICACIÓN</strong><br />
    ${esc(input.city)}, República Dominicana ·
    <strong>${esc(input.letterDateText)}</strong>
  </p>

  <p>
    Señor(a): <strong>${esc(input.tenantName)}</strong><br />
    Domicilio en el inmueble arrendado: ${esc(input.unitAddress)}
  </p>

  ${bodyHtml}

  <p>Sin otro particular, reitero mis sentimientos de consideración y estima.</p>
  <p class="closing">Atentamente,</p>

  <div class="sign">
    <div class="sign-space"></div>
    <div class="sign-caption">
      ${esc(input.landlordName)}<br />Arrendador(a)
    </div>
  </div>
</body>
</html>`;
}

/**
 * Self-contained one-page formal notification HTML for Electron print/PDF.
 */
export function buildNotificationPrintHtml(input: NotificationPrintInput): string {
  if (input.kind === "desalojo") {
    const vacate = input.vacateByDateText || input.effectiveDateText || "—";
    const title = "NOTIFICACIÓN FORMAL DE PETICIÓN DE DESALOJO";
    const body = `
  <p><strong>Asunto:</strong> Petición de desalojo del inmueble arrendado</p>
  <p>Distinguido(a) señor(a):</p>
  <p>
    Por medio de la presente, quien suscribe, ${esc(input.landlordName)},
    en su calidad de propietario(a) y arrendador(a) del inmueble ubicado en
    ${esc(input.unitAddress)}, le notifica formalmente la petición de desalojo
    del referido inmueble, en relación con el Contrato de Arrendamiento suscrito
    en fecha <strong>${esc(input.contractDateText)}</strong>.
  </p>
  <p>
    Se solicita desalojar y entregar el inmueble a más tardar el día
    <strong>${esc(vacate)}</strong>, en las condiciones que se indiquen conforme
    a la normativa y al contrato aplicable.
  </p>
  <p class="note">
    Texto modelo provisional — el contenido legal definitivo de desalojo se
    cargará en una versión posterior.
  </p>`;
    return letterShell(input, title, body);
  }

  const pct = String(input.percent);
  const title = `NOTIFICACIÓN FORMAL DE AJUSTE ANUAL DEL ${esc(pct)}% DE ARRENDAMIENTO`;
  const body = `
  <p><strong>Asunto:</strong> Notificación de incremento del alquiler en un ${esc(pct)}%</p>
  <p>Distinguido(a) señor(a):</p>
  <p>
    Por medio de la presente, quien suscribe, ${esc(input.landlordName)},
    en su calidad de propietario(a) y arrendador(a) del inmueble ubicado en
    ${esc(input.unitAddress)}, le notifica formalmente que, en virtud del Contrato de Arrendamiento
    suscrito entre las partes en fecha <strong>${esc(input.contractDateText)}</strong>, se procederá a realizar un
    ajuste del alquiler correspondiente al próximo período anual.
  </p>
  <p>
    En consecuencia, el monto del alquiler mensual actualmente pagado, ascendente a
    RD$<strong>${esc(input.currentAmountText)}</strong>, será incrementado en un
    ${esc(pct)}%, por lo que el nuevo monto del alquiler mensual será de
    RD$<strong>${esc(input.newAmountText)}</strong>, efectivo a partir del día
    <strong>${esc(input.effectiveDateText)}</strong>.
  </p>
  <p>
    La presente notificación se realiza con la debida antelación. Las demás cláusulas, condiciones,
    obligaciones y derechos del contrato permanecen vigentes e inalterables.
  </p>`;
  return letterShell(input, title, body);
}
