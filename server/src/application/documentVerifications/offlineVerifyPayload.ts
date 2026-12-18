import type { DocumentVerification } from "../../domain/documentVerification.js";

function kindLabel(kind: string): string {
  switch (kind) {
    case "receipt":
      return "Recibo";
    case "deposit":
      return "Depósito";
    case "mora":
      return "Aviso de mora";
    case "notification":
      return "Notificación";
    default:
      return "Documento";
  }
}

function formatWhen(d: Date): string {
  try {
    return new Intl.DateTimeFormat("es-DO", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      timeZoneName: "short",
    }).format(d);
  } catch {
    return d.toISOString();
  }
}

/**
 * Self-contained text encoded in the print QR (readable offline by phone cameras).
 */
export function buildOfflineVerifyPayload(row: DocumentVerification): string {
  const period = [
    row.periodLabel,
    row.apartment ? `Apt ${row.apartment}` : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const amount = [row.amountFormatted, row.payStatus]
    .filter(Boolean)
    .join(" · ");

  const lines = [
    `Habitare · ${kindLabel(row.docKind)}`,
    `Residencial: ${row.companyName}`,
    `No. ${row.docNumber}`,
    `Generado: ${formatWhen(row.generatedAt)}`,
    `Impreso por: ${row.printedByDisplay} (@${row.printedByUsername})`,
  ];
  if (period) lines.push(`Periodo: ${period}`);
  if (amount) lines.push(`Monto: ${amount}`);
  lines.push(`id: ${row.token} · v: ${row.fingerprint}`);
  return lines.join("\n");
}
