/**
 * Receipt number format: {SITE}/{seq:03d}{year}
 * Example: Moreta Reyes → MR/0012026 (1st receipt for that tenant, issue year 2026).
 * Uniqueness is per tenant (same display number can exist for different tenants).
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

export function buildReceiptNumber(input: {
  initials: string;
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
  const seq = String(input.sequence).padStart(3, "0");
  return `${initials}/${seq}${input.year}`;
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
