import type { DocumentVerification } from "../../domain/documentVerification.js";

function esc(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function formatWhen(d: Date): string {
  try {
    return new Intl.DateTimeFormat("es-DO", {
      day: "2-digit",
      month: "short",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

function kindLabel(kind: string): string {
  switch (kind) {
    case "receipt":
      return "Recibo de alquiler";
    case "deposit":
      return "Recibo de depósito";
    case "mora":
      return "Aviso de mora";
    case "notification":
      return "Notificación";
    default:
      return "Documento";
  }
}

/**
 * Self-contained mobile veracity card HTML (public GET /v/:token).
 */
export function buildVerifyHtml(row: DocumentVerification): string {
  const voided = row.status === "voided";
  const statusLabel = voided ? "Anulado" : "Documento válido";
  const statusClass = voided ? "bad" : "ok";
  const period =
    [row.periodLabel, row.apartment ? `Apt ${row.apartment}` : null]
      .filter(Boolean)
      .join(" · ") || "—";
  const amount = [row.amountFormatted, row.payStatus]
    .filter(Boolean)
    .join(" · ");

  return `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>Habitare · Veracidad</title>
  <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:wght@600;700&family=Manrope:wght@600;700;800&display=swap" rel="stylesheet" />
  <style>
    :root {
      --ink: #1a2420;
      --muted: #5a675f;
      --line: #d5cdc0;
      --green-900: #0b3d2e;
      --green-700: #1b6b4f;
    }
    * { box-sizing: border-box; }
    body {
      margin: 0;
      min-height: 100vh;
      font-family: Manrope, system-ui, sans-serif;
      color: var(--ink);
      background:
        radial-gradient(900px 420px at 100% -10%, #e8f2ed 0%, transparent 55%),
        linear-gradient(180deg, #f7f4ee, #ebe4d8);
      padding: 24px 16px 40px;
    }
    .card {
      max-width: 420px;
      margin: 0 auto;
      border-radius: 22px;
      padding: 20px 18px;
      background:
        radial-gradient(520px 240px at 100% -20%, #e8f2ed 0%, transparent 55%),
        linear-gradient(180deg, #fffcf7, #f4f0e8);
      border: 1px solid var(--line);
      box-shadow: 0 18px 48px rgba(26, 36, 32, 0.1);
    }
    .top {
      display: flex;
      align-items: center;
      justify-content: space-between;
      gap: 10px;
      margin-bottom: 16px;
    }
    .brand {
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 1.25rem;
      font-weight: 700;
      color: var(--green-900);
    }
    .pill {
      display: inline-flex;
      padding: 5px 10px;
      border-radius: 999px;
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.04em;
      text-transform: uppercase;
    }
    .pill.ok { background: #dff3ea; color: #0b3d2e; }
    .pill.bad { background: #fde8e8; color: #8b1e1e; }
    .hero {
      padding: 14px;
      border-radius: 16px;
      background: rgba(255,255,255,0.88);
      border: 1px solid rgba(213,205,192,0.95);
      margin-bottom: 12px;
    }
    .company {
      margin: 0;
      font-size: 0.7rem;
      font-weight: 800;
      letter-spacing: 0.06em;
      text-transform: uppercase;
      color: var(--muted);
    }
    h1 {
      margin: 4px 0 0;
      font-family: "Cormorant Garamond", Georgia, serif;
      font-size: 1.45rem;
      font-weight: 600;
      color: var(--green-900);
      line-height: 1.15;
    }
    .no {
      margin: 6px 0 0;
      font-size: 0.9rem;
      font-weight: 700;
    }
    .void {
      margin: 0 0 12px;
      padding: 12px 14px;
      border-radius: 12px;
      background: #fde8e8;
      color: #6e1818;
      font-size: 0.86rem;
      font-weight: 600;
      line-height: 1.45;
    }
    dl {
      margin: 0;
      border-radius: 14px;
      overflow: hidden;
      border: 1px solid rgba(213,205,192,0.95);
      background: #fff;
    }
    dl > div {
      padding: 12px 14px;
      border-bottom: 1px solid #eee8de;
    }
    dl > div:last-child { border-bottom: 0; }
    dt {
      margin: 0;
      font-size: 0.68rem;
      font-weight: 800;
      letter-spacing: 0.05em;
      text-transform: uppercase;
      color: var(--muted);
    }
    dd {
      margin: 3px 0 0;
      font-size: 0.95rem;
      font-weight: 700;
    }
    .handle { color: var(--green-700); }
    .foot {
      margin-top: 16px;
      display: flex;
      justify-content: space-between;
      gap: 8px;
      font-size: 0.7rem;
      font-weight: 700;
      color: #8a948d;
    }
  </style>
</head>
<body>
  <main class="card">
    <div class="top">
      <span class="brand">Habitare</span>
      <span class="pill ${statusClass}">${esc(statusLabel)}</span>
    </div>
    <div class="hero">
      <p class="company">${esc(row.companyName)}</p>
      <h1>${esc(kindLabel(row.docKind))}</h1>
      <p class="no">${esc(row.docNumber)}</p>
    </div>
    ${
      voided
        ? `<p class="void">Este documento fue anulado${
            row.voidedAt ? ` el ${esc(formatWhen(row.voidedAt))}` : ""
          }. No es válido como comprobante.</p>`
        : ""
    }
    <dl>
      <div>
        <dt>Generado</dt>
        <dd>${esc(formatWhen(row.generatedAt))}</dd>
      </div>
      <div>
        <dt>Impreso por</dt>
        <dd>${esc(row.printedByDisplay)} <span class="handle">@${esc(row.printedByUsername)}</span></dd>
      </div>
      <div>
        <dt>Periodo</dt>
        <dd>${esc(period)}</dd>
      </div>
      ${amount ? `<div><dt>Monto</dt><dd>${esc(amount)}</dd></div>` : ""}
    </dl>
    <div class="foot">
      <span>Huella · ${esc(row.fingerprint)}</span>
      <span>Token · ${esc(row.token)}</span>
    </div>
  </main>
</body>
</html>`;
}
