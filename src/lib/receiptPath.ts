const MONTHS_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

/** Max PDF files kept under each tenant/month folder. */
export const MAX_RECEIPT_PDFS_PER_MONTH = 5;

export type ReceiptPathInput = {
  tenantName: string;
  monthIndex: number;
  year: number;
  /** Optional preview of next slot (Electron assigns the real sequence). */
  sequence?: number;
};

/** Sanitize folder/file segments for Windows paths. */
export function sanitizePathSegment(value: string): string {
  return value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "");
}

export function monthNameEs(monthIndex: number): string {
  if (monthIndex < 0 || monthIndex > 11) {
    throw new RangeError("monthIndex must be 0–11");
  }
  return MONTHS_ES[monthIndex];
}

export function formatReceiptPdfSequence(sequence: number): string {
  if (!Number.isFinite(sequence) || sequence < 1) {
    throw new RangeError("sequence must be >= 1");
  }
  return String(Math.trunc(sequence)).padStart(2, "0");
}

/**
 * File name base without sequence: `{Inquilino} - {Mes}`
 */
export function buildReceiptFileBase(input: {
  tenantName: string;
  monthIndex: number;
}): string {
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthNameEs(input.monthIndex);
  return sanitizePathSegment(`${name} - ${month}`);
}

/**
 * Documents\Habitare\{Inquilino}\{Mes Año}\{Inquilino} - {Mes} - 01.pdf
 * Max 5 PDFs per tenant/month folder (01…05; al 06 borra el 01).
 */
export function buildReceiptSavePath(input: ReceiptPathInput): {
  root: string;
  tenantFolder: string;
  monthFolder: string;
  fileBase: string;
  fileName: string;
  fullPath: string;
} {
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthNameEs(input.monthIndex);
  const year = String(input.year);
  const tenantFolder = name;
  const monthFolder = sanitizePathSegment(`${month} ${year}`);
  const fileBase = buildReceiptFileBase(input);
  const seq = formatReceiptPdfSequence(input.sequence ?? 1);
  const fileName = `${fileBase} - ${seq}.pdf`;
  const root = "Mis Documentos\\Habitare";
  const fullPath = `${root}\\${tenantFolder}\\${monthFolder}\\${fileName}`;
  return { root, tenantFolder, monthFolder, fileBase, fileName, fullPath };
}

export function isHistoricPeriod(
  monthIndex: number,
  year: number,
  now: Date = new Date(),
): boolean {
  const current = now.getFullYear() * 12 + now.getMonth();
  const target = year * 12 + monthIndex;
  return target < current;
}
