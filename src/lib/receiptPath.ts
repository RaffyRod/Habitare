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

const MONTHS_EN = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
] as const;

/** Locale used for PDF folder / file month segments. */
export type PathLocale = "es" | "en";

/** Max PDF files kept under each tenant/month/type folder. */
export const MAX_RECEIPT_PDFS_PER_MONTH = 5;

export type ReceiptPathKind = "mensualidad" | "deposito";

export type ReceiptPathInput = {
  tenantName: string;
  monthIndex: number;
  year: number;
  /** Optional preview of next slot (Electron assigns the real sequence). */
  sequence?: number;
  /** Subfolder under month: mensualidad | deposito */
  kind?: ReceiptPathKind;
  /** Month names in path follow UI locale (default ES). */
  locale?: PathLocale;
};

/** Sanitize folder/file segments for Windows paths. */
export function sanitizePathSegment(value: string): string {
  return value
    .trim()
    .replace(/[<>:"/\\|?*\u0000-\u001f]/g, "")
    .replace(/\s+/g, " ")
    .replace(/[. ]+$/g, "");
}

/**
 * Full month name for paths and UI (ES or EN).
 */
export function monthName(
  monthIndex: number,
  locale: PathLocale = "es",
): string {
  if (monthIndex < 0 || monthIndex > 11) {
    throw new RangeError("monthIndex must be 0–11");
  }
  return locale === "en" ? MONTHS_EN[monthIndex] : MONTHS_ES[monthIndex];
}

/** @deprecated Prefer monthName(index, locale). Kept for ES callers. */
export function monthNameEs(monthIndex: number): string {
  return monthName(monthIndex, "es");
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
  locale?: PathLocale;
}): string {
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthName(input.monthIndex, input.locale ?? "es");
  return sanitizePathSegment(`${name} - ${month}`);
}

/**
 * Normalize receipt class folder name.
 */
export function receiptTypeFolder(
  kind: ReceiptPathKind | string | undefined,
): ReceiptPathKind {
  return kind === "deposito" ? "deposito" : "mensualidad";
}

/**
 * Documents\Habitare\{Inquilino}\{Mes Año}\{mensualidad|deposito}\{Inquilino} - {Mes} - 01.pdf
 * Max 5 PDFs per tenant/month/type folder (01…05; al 06 borra el 01).
 * Month folder/file names follow `locale` (ES default).
 */
export function buildReceiptSavePath(input: ReceiptPathInput): {
  root: string;
  tenantFolder: string;
  monthFolder: string;
  typeFolder: ReceiptPathKind;
  fileBase: string;
  fileName: string;
  fullPath: string;
} {
  const locale = input.locale ?? "es";
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthName(input.monthIndex, locale);
  const year = String(input.year);
  const tenantFolder = name;
  const monthFolder = sanitizePathSegment(`${month} ${year}`);
  const typeFolder = receiptTypeFolder(input.kind);
  const fileBase = buildReceiptFileBase({
    tenantName: input.tenantName,
    monthIndex: input.monthIndex,
    locale,
  });
  const seq = formatReceiptPdfSequence(input.sequence ?? 1);
  const fileName = `${fileBase} - ${seq}.pdf`;
  const root = "Mis Documentos\\Habitare";
  const fullPath = `${root}\\${tenantFolder}\\${monthFolder}\\${typeFolder}\\${fileName}`;
  return {
    root,
    tenantFolder,
    monthFolder,
    typeFolder,
    fileBase,
    fileName,
    fullPath,
  };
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
