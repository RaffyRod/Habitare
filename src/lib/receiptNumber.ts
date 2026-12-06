/**
 * Receipt number format: {SITE}/{section}-{apartment}/{seq:03d}{year}
 * Example: Moreta Reyes, sección A, apt 1A → MR/A-1A/0012026
 * Globally unique (unit + sequence + year).
 */

export function siteInitials(label: string): string {
  const parts = label
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .split(/[\s/-]+/)
    .filter(Boolean);
  if (parts.length === 0) return "XX";
  if (parts.length === 1) {
    return parts[0]!.slice(0, 2).toUpperCase().padEnd(2, "X");
  }
  return (parts[0]![0]! + parts[1]![0]!).toUpperCase();
}

/** Keep only letters/digits for stable number segments. */
export function receiptUnitPart(value: string): string {
  const cleaned = value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9]/g, "")
    .toUpperCase();
  return cleaned || "X";
}

export function buildReceiptNumber(input: {
  initials: string;
  section: string;
  apartment: string;
  sequence: number;
  year: number;
}): string {
  if (!Number.isInteger(input.sequence) || input.sequence < 1) {
    throw new RangeError("sequence must be an integer >= 1");
  }
  if (!Number.isInteger(input.year) || input.year < 2000 || input.year > 9999) {
    throw new RangeError("year must be a 4-digit year");
  }
  const initials = input.initials.trim().toUpperCase() || "XX";
  const section = receiptUnitPart(input.section);
  const apartment = receiptUnitPart(input.apartment);
  const seq = String(input.sequence).padStart(3, "0");
  return `${initials}/${section}-${apartment}/${seq}${input.year}`;
}

/** Next sequence for a tenant = existing receipt count + 1 */
export function nextReceiptSequence(existingCount: number): number {
  if (!Number.isInteger(existingCount) || existingCount < 0) {
    throw new RangeError("existingCount must be an integer >= 0");
  }
  return existingCount + 1;
}

export function matchesReceiptSearch(
  query: string,
  receipt: { number: string; tenantName: string; apartment?: string },
): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const number = receipt.number.toLowerCase();
  const name = receipt.tenantName.toLowerCase();
  const apt = (receipt.apartment ?? "").toLowerCase();
  const composite = `${name} ${number}`.trim();
  return (
    number.includes(q) ||
    name.includes(q) ||
    apt.includes(q) ||
    composite.includes(q) ||
    q.split(/\s+/).every((token) => composite.includes(token))
  );
}
