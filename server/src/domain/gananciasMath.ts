/**
 * Money math for Ganancias — all arithmetic in integer cents
 * so income − egresos = neto cannot drift from float error.
 */

export function toCents(amount: number): number {
  if (!Number.isFinite(amount)) return 0;
  return Math.round(amount * 100);
}

export function fromCents(cents: number): number {
  return cents / 100;
}

export type StructurePartsCents = {
  incomeCents: number;
  maintAptsCents: number;
  maintAreasCents: number;
  legalCents: number;
};

/** Egresos de estructura = mant. aptos + mant. áreas + legales. */
export function structureEgresosCents(parts: StructurePartsCents): number {
  return parts.maintAptsCents + parts.maintAreasCents + parts.legalCents;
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

export type StructureMoney = {
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  egresos: number;
  net: number;
};

export function buildStructureMoney(
  parts: StructurePartsCents,
): StructureMoney {
  const egresosCents = structureEgresosCents(parts);
  const netCents = structureNetCents(parts);
  assertMoneyIdentity(parts.incomeCents, egresosCents, netCents, "estructura");
  return {
    income: fromCents(parts.incomeCents),
    maintApts: fromCents(parts.maintAptsCents),
    maintAreas: fromCents(parts.maintAreasCents),
    legal: fromCents(parts.legalCents),
    egresos: fromCents(egresosCents),
    net: fromCents(netCents),
  };
}

export type AptMoney = {
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
};

export function buildAptMoney(parts: AptPartsCents): AptMoney {
  const egresosCents = parts.legalCents + parts.maintCents;
  const netCents = aptNetCents(parts);
  assertMoneyIdentity(parts.incomeCents, egresosCents, netCents, "apto");
  return {
    income: fromCents(parts.incomeCents),
    maint: fromCents(parts.maintCents),
    legal: fromCents(parts.legalCents),
    egresos: fromCents(egresosCents),
    net: fromCents(netCents),
  };
}
