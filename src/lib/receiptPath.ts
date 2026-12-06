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

export type ReceiptPathInput = {
  tenantName: string;
  monthIndex: number;
  year: number;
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

/**
 * Documents\Habitare\{Mes Año}\{Inquilino - Mes}\{Inquilino - Mes - Año}.pdf
 */
export function buildReceiptSavePath(input: ReceiptPathInput): {
  root: string;
  monthFolder: string;
  tenantFolder: string;
  fileName: string;
  fullPath: string;
} {
  const name = sanitizePathSegment(input.tenantName) || "Inquilino";
  const month = monthNameEs(input.monthIndex);
  const year = String(input.year);
  const monthFolder = sanitizePathSegment(`${month} ${year}`);
  const tenantFolder = sanitizePathSegment(`${name} - ${month}`);
  const fileName = sanitizePathSegment(`${name} - ${month} - ${year}`) + ".pdf";
  const root = "Mis Documentos\\Habitare";
  const fullPath = `${root}\\${monthFolder}\\${tenantFolder}\\${fileName}`;
  return { root, monthFolder, tenantFolder, fileName, fullPath };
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
