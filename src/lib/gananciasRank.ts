/** Ranking fields for Mejor apto / Menor neto cards (client-side). */
export type AptRankRow = {
  net: number;
  income: number;
  /** Rent shortfall (table column), not expense-gap. */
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
