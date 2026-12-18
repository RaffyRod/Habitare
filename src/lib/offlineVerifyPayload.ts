export type OfflineVerifyPayloadInput = {
  docKind: "receipt" | "deposit" | "notification" | "mora" | string;
  docNumber: string;
  companyName: string;
  generatedAt: Date | string;
  printedByDisplay: string;
  printedByUsername: string;
  periodLabel?: string | null;
  apartment?: string | null;
  amountFormatted?: string | null;
  payStatus?: string | null;
  token: string;
  fingerprint: string;
};

function kindLabel(kind: string): string {
  switch (kind) {
    case "receipt":
      return "Recibo";
    case "deposit":
      return "Depósito";
    case "mora":
      return "Mora";
    case "notification":
      return "Aviso";
    default:
      return "Doc";
  }
}

function formatWhen(value: Date | string): string {
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return String(value);
  try {
    return new Intl.DateTimeFormat("es-DO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

/**
 * Plain-text payload (always readable; also QR fallback).
 */
export function buildOfflineVerifyPayload(
  input: OfflineVerifyPayloadInput,
): string {
  const period = [
    input.periodLabel,
    input.apartment ? `Apt ${input.apartment}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const amount = [input.amountFormatted, input.payStatus]
    .filter(Boolean)
    .join(" · ");

  const lines = [
    `Habitare · ${kindLabel(input.docKind)}`,
    `Residencial: ${input.companyName.trim()}`,
    `No. ${input.docNumber.trim()}`,
    `Generado: ${formatWhen(input.generatedAt)}`,
    `Impreso por: ${input.printedByDisplay.trim()} (@${input.printedByUsername.trim()})`,
  ];
  if (period) lines.push(`Periodo: ${period}`);
  if (amount) lines.push(`Monto: ${amount}`);
  lines.push(`id: ${input.token} · v: ${input.fingerprint}`);
  return lines.join("\n");
}

/**
 * Tiny veracity card — sized to fit a scannable QR as data:text/html.
 */
export function buildOfflineVerifyHtml(
  input: OfflineVerifyPayloadInput,
): string {
  const period =
    [input.periodLabel, input.apartment ? `Apt ${input.apartment}` : null]
      .filter(Boolean)
      .join(" · ") || "—";
  const amount =
    [input.amountFormatted, input.payStatus].filter(Boolean).join(" · ") || "—";

  return `<meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Habitare</title><style>
body{margin:0;padding:12px;font:14px system-ui;background:#f3efe6;color:#1a2420}
.c{max-width:360px;margin:auto;background:#fffcf7;border:1px solid #d5cdc0;border-radius:14px;padding:12px}
.t{display:flex;justify-content:space-between;align-items:center}
.b{font-weight:800;color:#0b3d2e}.o{font-size:10px;font-weight:800;background:#dff3ea;padding:3px 7px;border-radius:99px}
.m{margin:8px 0;padding:8px;background:#fff;border:1px solid #e4ddd0;border-radius:10px}
.k{font-size:10px;font-weight:800;color:#5a675f;text-transform:uppercase}
.h{font-size:18px;color:#0b3d2e;margin-top:2px}.n{font-weight:700;margin-top:2px}
.r{padding:6px 0;border-top:1px solid #eee8de}.l{font-size:10px;font-weight:800;color:#5a675f;text-transform:uppercase}.v{font-weight:700}
.u{color:#1b6b4f}.f{display:flex;justify-content:space-between;font-size:10px;font-weight:700;color:#8a948d;margin-top:8px}
</style><div class=c><div class=t><span class=b>Habitare</span><span class=o>Válido</span></div>
<div class=m><div class=k>${esc(input.companyName.trim())}</div><div class=h>${esc(kindLabel(input.docKind))}</div><div class=n>${esc(input.docNumber.trim())}</div></div>
<div class=m>
<div class=r style=border:0><div class=l>Generado</div><div class=v>${esc(formatWhen(input.generatedAt))}</div></div>
<div class=r><div class=l>Impreso</div><div class=v>${esc(input.printedByDisplay.trim())} <span class=u>@${esc(input.printedByUsername.trim())}</span></div></div>
<div class=r><div class=l>Periodo</div><div class=v>${esc(period)}</div></div>
<div class=r><div class=l>Monto</div><div class=v>${esc(amount)}</div></div>
</div>
<div class=f><span>v:${esc(input.fingerprint)}</span><span>${esc(input.token)}</span></div></div>`;
}

/**
 * Content encoded in the printed QR.
 * Plain text only: Android Camera reads it offline; data:HTML URIs are often blocked.
 */
export function buildOfflineVerifyQrContent(
  input: OfflineVerifyPayloadInput,
): string {
  return buildOfflineVerifyPayload(input);
}
