import * as XLSX from "xlsx";
import type { CreateTenantInput } from "../../domain/tenant.js";
import { ValidationError } from "../../domain/errors.js";

export type ParsedImportRow = CreateTenantInput & { sourceRow: number };

const SECTION_KEYS = ["seccion", "sección", "section", "sec"];
const APT_KEYS = ["apt", "apto", "apartamento", "apartment", "unidad"];
const NAME_KEYS = ["nombre", "fullname", "full_name", "name", "inquilino"];
const PHONE_KEYS = [
  "numero de telefono",
  "número de teléfono",
  "telefono",
  "teléfono",
  "phone",
  "celular",
];
const RENT_NEW_KEYS = [
  "nuevo alquiler",
  "alquiler nuevo",
  "rentamount",
  "rent_amount",
  "alquiler",
];
const RENT_CURRENT_KEYS = ["actual alquiler", "alquiler actual"];
const PAYMENT_DAY_KEYS = [
  "dia de pago",
  "día de pago",
  "paymentday",
  "payment_day",
  "diapago",
];
const EXPIRES_KEYS = [
  "vencimiento",
  "contractexpireson",
  "contract_expires_on",
  "vence",
  "fecha vencimiento",
];

function normalizeKey(key: string): string {
  return key
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase()
    .replace(/\s+/g, " ");
}

function pick(row: Record<string, unknown>, aliases: string[]): unknown {
  const map = new Map<string, unknown>();
  for (const [k, v] of Object.entries(row)) {
    map.set(normalizeKey(k), v);
  }
  for (const alias of aliases) {
    if (map.has(alias)) return map.get(alias);
  }
  return undefined;
}

function asString(value: unknown): string {
  if (value === null || value === undefined) return "";
  return String(value).trim();
}

function asPhone(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  const digits = String(value).replace(/\D/g, "");
  return digits || null;
}

function asNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) return value;
  const cleaned = String(value).replace(/[^\d.-]/g, "");
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

/** Excel serial date → YYYY-MM-DD (UTC noon-safe). */
export function excelSerialToIsoDate(serial: number): string {
  const utc = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(utc);
  const y = d.getUTCFullYear();
  const m = String(d.getUTCMonth() + 1).padStart(2, "0");
  const day = String(d.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function asIsoDate(value: unknown): string | null {
  if (value === null || value === undefined || value === "") return null;
  if (typeof value === "number" && Number.isFinite(value)) {
    return excelSerialToIsoDate(value);
  }
  const text = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    const d = new Date(parsed);
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }
  return null;
}

function mapRow(
  row: Record<string, unknown>,
  sourceRow: number,
  defaultPaymentDay: number,
): ParsedImportRow {
  const section = asString(pick(row, SECTION_KEYS)).toUpperCase();
  const apartment = asString(pick(row, APT_KEYS)).toUpperCase();
  const fullName = asString(pick(row, NAME_KEYS));
  const phone = asPhone(pick(row, PHONE_KEYS));
  const rentNew = asNumber(pick(row, RENT_NEW_KEYS));
  const rentCurrent = asNumber(pick(row, RENT_CURRENT_KEYS));
  const rentAmount = rentNew ?? rentCurrent;
  const paymentRaw = asNumber(pick(row, PAYMENT_DAY_KEYS));
  const paymentDay =
    paymentRaw !== null &&
    Number.isInteger(paymentRaw) &&
    paymentRaw >= 1 &&
    paymentRaw <= 30
      ? paymentRaw
      : defaultPaymentDay;
  const contractExpiresOn = asIsoDate(pick(row, EXPIRES_KEYS));

  if (!section || !apartment || !fullName) {
    throw new ValidationError(
      `Fila ${sourceRow}: faltan sección, apartamento o nombre`,
    );
  }
  if (rentAmount == null || !Number.isFinite(rentAmount) || rentAmount <= 0) {
    throw new ValidationError(
      `Fila ${sourceRow}: el alquiler debe ser mayor que 0`,
    );
  }

  return {
    sourceRow,
    section,
    apartment,
    fullName,
    phone,
    rentAmount,
    paymentDay,
    contractExpiresOn,
  };
}

function rowsFromWorkbook(workbook: XLSX.WorkBook): Record<string, unknown>[] {
  const preferred =
    workbook.SheetNames.find(
      (n) => normalizeKey(n) === "inquilinos" || normalizeKey(n) === "tenants",
    ) ?? workbook.SheetNames[0];
  if (!preferred) return [];
  return XLSX.utils.sheet_to_json<Record<string, unknown>>(
    workbook.Sheets[preferred]!,
    { defval: null },
  );
}

function parseCsvOrExcelBuffer(
  buffer: Buffer,
  filename: string,
): Record<string, unknown>[] {
  const lower = filename.toLowerCase();
  if (lower.endsWith(".csv")) {
    const workbook = XLSX.read(buffer, { type: "buffer", raw: false });
    return rowsFromWorkbook(workbook);
  }
  if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
    const workbook = XLSX.read(buffer, { type: "buffer", cellDates: false });
    return rowsFromWorkbook(workbook);
  }
  throw new ValidationError(
    "Formato no soportado. Usa Excel (.xlsx/.xls), CSV o JSON",
  );
}

function parseJsonBuffer(buffer: Buffer): Record<string, unknown>[] {
  const text = buffer.toString("utf8").replace(/^\uFEFF/, "");
  const data = JSON.parse(text) as unknown;
  if (Array.isArray(data)) {
    return data as Record<string, unknown>[];
  }
  if (
    data &&
    typeof data === "object" &&
    (data as { format?: unknown }).format === "habitare-backup-v1"
  ) {
    throw new ValidationError(
      "Ese archivo es un backup completo. Usa «Restaurar backup» arriba en Configuración (no Importar inquilinos).",
    );
  }
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { tenants?: unknown }).tenants)
  ) {
    return (data as { tenants: Record<string, unknown>[] }).tenants;
  }
  if (
    data &&
    typeof data === "object" &&
    Array.isArray((data as { items?: unknown }).items)
  ) {
    return (data as { items: Record<string, unknown>[] }).items;
  }
  throw new ValidationError(
    "JSON inválido: se espera un arreglo o { tenants: [] }. Para backup completo usa «Restaurar backup».",
  );
}

/**
 * Parse tenant rows from Excel, CSV or JSON upload bytes.
 */
export function parseTenantImportFile(
  buffer: Buffer,
  filename: string,
  defaultPaymentDay = 5,
): ParsedImportRow[] {
  const lower = filename.toLowerCase();
  const rawRows = lower.endsWith(".json")
    ? parseJsonBuffer(buffer)
    : parseCsvOrExcelBuffer(buffer, filename);

  const parsed: ParsedImportRow[] = [];
  const errors: string[] = [];

  rawRows.forEach((row, index) => {
    try {
      parsed.push(mapRow(row, index + 2, defaultPaymentDay));
    } catch (err) {
      errors.push(err instanceof Error ? err.message : String(err));
    }
  });

  if (parsed.length === 0) {
    throw new ValidationError(
      errors[0] ?? "El archivo no contiene filas de inquilinos válidas",
    );
  }

  return parsed;
}
