import { DomainError } from "../../domain/errors.js";
import type { ReceiptRepository } from "../../domain/receipt.js";
import type { TenantRepository } from "../../domain/tenant.js";

function siteInitials(label: string): string {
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

function buildReceiptNumber(
  initials: string,
  sequence: number,
  year: number,
): string {
  return `${initials}/${String(sequence).padStart(3, "0")}${year}`;
}

export class GetNextReceiptNumber {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly receipts: ReceiptRepository,
    private readonly siteLabel: string = "Moreta Reyes",
  ) {}

  async execute(input: {
    tenantId: string;
    year: number;
  }): Promise<{ number: string; sequence: number; initials: string }> {
    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new DomainError("TENANT_NOT_FOUND", "Inquilino no existe en la BD", 404);
    }

    const existing = await this.receipts.countByTenantId(input.tenantId);
    const sequence = existing + 1;
    const initials = siteInitials(this.siteLabel);
    const number = buildReceiptNumber(initials, sequence, input.year);

    const clash = await this.receipts.findByTenantAndNumber(
      input.tenantId,
      number,
    );
    if (clash) {
      throw new DomainError(
        "RECEIPT_NUMBER_EXISTS",
        "Ese número de recibo ya existe para este inquilino",
        409,
      );
    }

    return { number, sequence, initials };
  }
}
