import type { NotificationKind } from "./notificationTypes";

export type NotificationPrintInput = {
  kind: NotificationKind;
  /** Unique filterable reference, e.g. NTF-20261206-A3F9 */
  notificationId: string;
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
  /** Used when kind === aumento | mora */
  percent: number;
  currentAmountText: string;
  newAmountText: string;
  effectiveDateText: string;
  /** Optional vacate-by date for desalojo (placeholder template). */
  vacateByDateText?: string;
  /** Mora-specific fields */
  periodLabelText?: string;
  dueDateText?: string;
  daysLateText?: string;
  moraAmountText?: string;
  totalDueText?: string;
  /** personalizada */
  customSubject?: string;
  customBody?: string;
  chargeAmountText?: string;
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
    @page { size: letter; margin: 11mm 13mm; }
    * { box-sizing: border-box; }
    html, body { height: auto; }
    body {
      margin: 0;
      color: #141414;
      font-family: "Times New Roman", Times, serif;
      font-size: 10.75pt;
      line-height: 1.55;
      text-align: justify;
    }
    .letterhead {
      display: grid;
      grid-template-columns: 16mm 1fr;
      gap: 3mm;
      align-items: center;
      margin-bottom: 2.5mm;
      text-align: left;
    }
    .letterhead img {
      width: 16mm;
      height: 16mm;
      object-fit: contain;
      border-radius: 50%;
    }
    .site {
      font-family: Georgia, "Times New Roman", serif;
      font-size: 13.5pt;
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
      font-size: 12.5pt;
      text-align: center;
      margin: 2mm 0 3.5mm;
      line-height: 1.25;
      font-weight: 700;
    }
    p { margin: 0 0 3mm; }
    .sign-block {
      margin-top: 4mm;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sign {
      margin-top: 6mm;
      width: 62mm;
      text-align: center;
      page-break-inside: avoid;
      break-inside: avoid;
    }
    .sign-space {
      height: 14mm;
      border-bottom: 1px solid #222;
    }
    .sign-caption {
      margin-top: 2mm;
      font-size: 10pt;
      line-height: 1.3;
    }
    .closing { text-align: left; margin: 0; }
    .ref {
      margin: 0 0 3mm;
      font-size: 9pt;
      color: #444;
      text-align: left;
    }
    .note {
      margin-top: 3mm;
      padding: 2mm 3mm;
      border: 1px dashed #999;
      font-size: 9pt;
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
  <p class="ref"><strong>Ref.</strong> ${esc(input.notificationId)}</p>

  <p>
    Señor(a): <strong>${esc(input.tenantName)}</strong><br />
    Domicilio en el inmueble arrendado: ${esc(input.unitAddress)}
  </p>

  ${bodyHtml}

  <div class="sign-block">
    <p>Sin otro particular, reitero mis sentimientos de consideración y estima.</p>
    <p class="closing">Atentamente,</p>
    <div class="sign">
      <div class="sign-space"></div>
      <div class="sign-caption">
        ${esc(input.landlordName)}<br />Arrendador(a)
      </div>
    </div>
  </div>
</body>
</html>`;
}

/**
 * Self-contained one-page formal notification HTML for Electron print/PDF.
 */
export function buildNotificationPrintHtml(
  input: NotificationPrintInput,
): string {
  if (input.kind === "personalizada") {
    const title = "NOTIFICACIÓN FORMAL";
    const subject = input.customSubject?.trim() || "Comunicación oficial";
    const bodyText = input.customBody?.trim() || "—";
    const charge = input.chargeAmountText?.trim();
    const body = `
  <p><strong>Asunto:</strong> ${esc(subject)}</p>
  <p>Distinguido(a) señor(a):</p>
  <p style="white-space:pre-wrap">${esc(bodyText)}</p>
  ${
    charge
      ? `<p class="note"><strong>Monto a cobrar:</strong> RD$${esc(charge)}</p>`
      : ""
  }`;
    return letterShell(input, title, body);
  }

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
    del referido inmueble, en relación con el Contrato de Alquiler suscrito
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

  if (input.kind === "mora") {
    const title = "NOTIFICACIÓN FORMAL DE ATRASO DE PAGO (MORA)";
    const pct = String(input.percent);
    const body = `
  <p><strong>Asunto:</strong> Aviso de mora por alquiler vencido</p>
  <p>Distinguido(a) señor(a):</p>
  <p>
    Por medio de la presente, quien suscribe, ${esc(input.landlordName)},
    en su calidad de propietario(a) y arrendador(a) del inmueble ubicado en
    ${esc(input.unitAddress)}, le notifica formalmente el atraso en el pago del
    alquiler correspondiente al período de
    <strong>${esc(input.periodLabelText || "—")}</strong>, en relación con el
    Contrato de Alquiler suscrito entre las partes en fecha
    <strong>${esc(input.contractDateText)}</strong>.
  </p>
  <p>
    La fecha de pago pactada para dicho período venció el día
    <strong>${esc(input.dueDateText || "—")}</strong>. A la fecha de esta
    notificación han transcurrido
    <strong>${esc(input.daysLateText || "—")}</strong> de atraso (umbral: 5 días),
    sin que conste el cobro del alquiler mensual ascendente a RD$<strong>${esc(
      input.currentAmountText,
    )}</strong>. Conforme a la configuración vigente, se aplica un cargo por
    mora del <strong>${esc(pct)}%</strong> (RD$<strong>${esc(
      input.moraAmountText || "0.00",
    )}</strong>), por lo que el total a regularizar asciende a RD$<strong>${esc(
      input.totalDueText || input.newAmountText,
    )}</strong>.
  </p>
  <p>
    Se requiere proceder al pago total de la suma adeudada a la mayor brevedad.
    Las demás cláusulas del contrato permanecen vigentes.
  </p>
  <p>
    La presente se emite bajo principios de buena fe contractual y fuerza
    obligatoria de los contratos del derecho dominicano.
  </p>`;
    return letterShell(input, title, body);
  }

  const pct = String(input.percent);
  const title = `NOTIFICACIÓN FORMAL DE AJUSTE ANUAL DEL ${esc(pct)}% DE ALQUILER`;
  const body = `
  <p><strong>Asunto:</strong> Notificación de incremento del alquiler en un ${esc(pct)}%</p>
  <p>Distinguido(a) señor(a):</p>
  <p>
    Por medio de la presente, quien suscribe, ${esc(input.landlordName)},
    en su calidad de propietario(a) y arrendador(a) del inmueble ubicado en
    ${esc(input.unitAddress)}, le notifica formalmente que, en virtud del Contrato de Alquiler
    suscrito entre las partes en fecha <strong>${esc(input.contractDateText)}</strong>
    —el cual contempla el aumento anual del ${esc(pct)}% del monto de alquiler—,
    se procederá a realizar dicho ajuste del próximo período anual.
  </p>
  <p>
    En consecuencia, el monto del alquiler mensual actualmente pagado, ascendente a
    RD$<strong>${esc(input.currentAmountText)}</strong>, será incrementado en un
    ${esc(pct)}% conforme a lo estipulado en el contrato, por lo que el nuevo monto del alquiler
    mensual será de RD$<strong>${esc(input.newAmountText)}</strong>, efectivo a partir del día
    <strong>${esc(input.effectiveDateText)}</strong>.
  </p>
  <p>
    La presente notificación se realiza con la debida antelación. Las demás cláusulas, condiciones,
    obligaciones y derechos del contrato permanecen vigentes e inalterables.
  </p>
  <p>
    Este ajuste se fundamenta en la cláusula contractual del aumento anual del ${esc(pct)}% y en los
    principios de autonomía de la voluntad, fuerza obligatoria de los contratos y buena fe
    contractual del derecho dominicano.
  </p>
  <p>
    Se agradece tomar las previsiones de pago conforme al nuevo monto; la comunicación se emite bajo
    principios de equidad, razonabilidad y buena fe contractual.
  </p>`;
  return letterShell(input, title, body);
}
