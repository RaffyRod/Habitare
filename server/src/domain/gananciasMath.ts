/**
 * Money math for Ganancias — all arithmetic in integer cents
 * so income − egresos = neto cannot drift from float error.
 *
 * Ingresos = alquiler realmente cobrado (recibos pagados + abonos parciales),
 * never projected rent and never the full amount of an unpaid/partial-without-abono receipt.
 */

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

type ReceiptLike = {
  type: string;
  status: string;
  amount: number;
  details?: Record<string, unknown> | null;
};

function readPartialAmount(
  details: Record<string, unknown> | null | undefined,
): number | null {
  if (!details) return null;
  const cobro =
    details.cobro && typeof details.cobro === "object"
      ? (details.cobro as Record<string, unknown>)
      : null;
  const fromCobro = cobro?.partialAmount;
  if (typeof fromCobro === "number" && Number.isFinite(fromCobro)) {
    return fromCobro;
  }
  const direct = details.partialAmount;
  if (typeof direct === "number" && Number.isFinite(direct)) return direct;
  return null;
}

/**
 * Cents actually collected from a rental receipt.
 * - pagado → full amount
 * - parcial → details.cobro.partialAmount (or details.partialAmount); 0 if unknown
 * - pendiente / other types → 0
 */
export function collectedRentCents(receipt: ReceiptLike): number {
  if (receipt.type !== "alquiler") return 0;
  if (receipt.status === "pagado") return toCents(receipt.amount);
  if (receipt.status !== "parcial") return 0;
  const partial = readPartialAmount(receipt.details);
  if (partial == null || partial <= 0) return 0;
  const capped = Math.min(partial, Math.max(0, receipt.amount));
  return toCents(capped);
}

export type StructurePartsCents = {
  incomeCents: number;
  maintAptsCents: number;
  maintAreasCents: number;
  legalCents: number;
  /** Building payroll (active employees), already period-scoped cents. */
  salariesCents?: number;
};

/** Egresos de estructura = mant. aptos + mant. áreas + legales + salarios. */
export function structureEgresosCents(parts: StructurePartsCents): number {
  return (
    parts.maintAptsCents +
    parts.maintAreasCents +
    parts.legalCents +
    (parts.salariesCents ?? 0)
  );
}

/** Neto estructura = ingresos − egresos. */
export function structureNetCents(parts: StructurePartsCents): number {
  return parts.incomeCents - structureEgresosCents(parts);
}

export type AptPartsCents = {
  incomeCents: number;
  maintCents: number;
  legalCents: number;
};

/** Neto apto = ingreso − legales − mant. del apto. */
export function aptNetCents(parts: AptPartsCents): number {
  return parts.incomeCents - parts.legalCents - parts.maintCents;
}

/**
 * Throws if the published identity does not hold in cents.
 * Call before returning API payloads.
 */
export function assertMoneyIdentity(
  incomeCents: number,
  egresosCents: number,
  netCents: number,
  label: string,
): void {
  const expected = incomeCents - egresosCents;
  if (expected !== netCents) {
    throw new Error(
      `Invariante de ganancias rota (${label}): ${incomeCents} − ${egresosCents} ≠ ${netCents}`,
    );
  }
}

/** Split signed net into gain (>=0) and faltante (>=0). */
export function splitGainFaltanteCents(netCents: number): {
  gainCents: number;
  faltanteCents: number;
} {
  return {
    gainCents: Math.max(0, netCents),
    faltanteCents: Math.max(0, -netCents),
  };
}

/**
 * Rent still owed for the period: expected alquiler − already collected.
 * Used for apartment-table Faltante (not the structure “egresos − cobrado” gap).
 */
export function rentShortfallCents(
  expectedRentCents: number,
  collectedCents: number,
): number {
  return Math.max(0, expectedRentCents - Math.max(0, collectedCents));
}

export type StructureMoney = {
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

export function buildStructureMoney(
  parts: StructurePartsCents,
): StructureMoney {
  const salariesCents = parts.salariesCents ?? 0;
  const egresosCents = structureEgresosCents(parts);
  const netCents = structureNetCents(parts);
  assertMoneyIdentity(parts.incomeCents, egresosCents, netCents, "estructura");
  const { gainCents, faltanteCents } = splitGainFaltanteCents(netCents);
  return {
    income: fromCents(parts.incomeCents),
    maintApts: fromCents(parts.maintAptsCents),
    maintAreas: fromCents(parts.maintAreasCents),
    legal: fromCents(parts.legalCents),
    salaries: fromCents(salariesCents),
    egresos: fromCents(egresosCents),
    net: fromCents(netCents),
    gain: fromCents(gainCents),
    faltante: fromCents(faltanteCents),
  };
}

export type AptMoney = {
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

export function buildAptMoney(parts: AptPartsCents): AptMoney {
  const egresosCents = parts.legalCents + parts.maintCents;
  const netCents = aptNetCents(parts);
  assertMoneyIdentity(parts.incomeCents, egresosCents, netCents, "apto");
  const { gainCents, faltanteCents } = splitGainFaltanteCents(netCents);
  return {
    income: fromCents(parts.incomeCents),
    maint: fromCents(parts.maintCents),
    legal: fromCents(parts.legalCents),
    egresos: fromCents(egresosCents),
    net: fromCents(netCents),
    gain: fromCents(gainCents),
    faltante: fromCents(faltanteCents),
  };
}

/** Ranking fields for Mejor apto / Menor neto cards. */
export type AptRankRow = {
  net: number;
  income: number;
  /** Rent shortfall (table Faltante), not expense-gap faltante. */
  faltante: number;
};

/**
 * Mejor apto: highest net; ties → less unpaid rent, then more cobrado.
 */
export function pickBestApt<T extends AptRankRow>(rows: T[]): T | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => {
    if (b.net !== a.net) return b.net - a.net;
    if (a.faltante !== b.faltante) return a.faltante - b.faltante;
    return b.income - a.income;
  })[0]!;
}

/**
 * Menor neto: lowest net; ties → more unpaid rent (worse collection).
 */
export function pickWorstApt<T extends AptRankRow>(rows: T[]): T | null {
  if (rows.length === 0) return null;
  return [...rows].sort((a, b) => {
    if (a.net !== b.net) return a.net - b.net;
    if (b.faltante !== a.faltante) return b.faltante - a.faltante;
    return a.income - b.income;
  })[0]!;
}
