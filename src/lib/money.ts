/** Format Dominican pesos on one line: RD$ 10,000.00 */
export function formatRd(amount: number): string {
  return `RD$\u00A0${amount.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatRdPlain(amount: number): string {
  return amount.toLocaleString("es-DO", {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  });
}
