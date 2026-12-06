export type TenantCsvRow = {
  section: string;
  apartment: string;
  fullName: string;
  phone: string | null;
  rentAmount: number;
  paymentDay: number;
  contractExpiresOn: string | null;
};

/**
 * Parse a simple CSV of tenants.
 * Header: section,apartment,fullName,phone,rentAmount,paymentDay,contractExpiresOn
 */
export function parseTenantCsv(text: string): TenantCsvRow[] {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length < 2) return [];

  const header = splitCsvLine(lines[0]!).map((h) => h.toLowerCase());
  const idx = (name: string) => header.indexOf(name);

  const iSection = idx("section");
  const iApt = idx("apartment");
  const iName = idx("fullname");
  const iPhone = idx("phone");
  const iRent = idx("rentamount");
  const iDay = idx("paymentday");
  const iExp = idx("contractexpireson");

  if (iSection < 0 || iApt < 0 || iName < 0) {
    throw new Error(
      "CSV inválido: faltan columnas section, apartment, fullName",
    );
  }

  const rows: TenantCsvRow[] = [];
  for (const line of lines.slice(1)) {
    const cols = splitCsvLine(line);
    const fullName = (cols[iName] ?? "").trim();
    const apartment = (cols[iApt] ?? "").trim();
    const section = (cols[iSection] ?? "").trim();
    if (!fullName || !apartment || !section) continue;

    const rentRaw = iRent >= 0 ? cols[iRent] : "0";
    const dayRaw = iDay >= 0 ? cols[iDay] : "5";
    const rentAmount = Number(String(rentRaw).replace(/,/g, ""));
    const paymentDay = Number(dayRaw);

    rows.push({
      section,
      apartment,
      fullName,
      phone: iPhone >= 0 ? (cols[iPhone]?.trim() || null) : null,
      rentAmount: Number.isFinite(rentAmount) ? rentAmount : 0,
      paymentDay:
        Number.isInteger(paymentDay) && paymentDay >= 1 && paymentDay <= 30
          ? paymentDay
          : 5,
      contractExpiresOn:
        iExp >= 0 && cols[iExp]?.trim() ? cols[iExp]!.trim() : null,
    });
  }
  return rows;
}

function splitCsvLine(line: string): string[] {
  const out: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]!;
    if (ch === '"') {
      inQuotes = !inQuotes;
      continue;
    }
    if (ch === "," && !inQuotes) {
      out.push(cur);
      cur = "";
      continue;
    }
    cur += ch;
  }
  out.push(cur);
  return out;
}
