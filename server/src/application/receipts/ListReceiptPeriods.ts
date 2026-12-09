import type { ReceiptPeriod, ReceiptRepository } from "../../domain/receipt.js";

/**
 * Distinct receipt periods from admin-entered data (no invented years/months).
 */
export class ListReceiptPeriods {
  constructor(private readonly receipts: ReceiptRepository) {}

  async execute(): Promise<ReceiptPeriod[]> {
    return this.receipts.listPeriods();
  }
}
