import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";

export type ListReceiptsFilter = {
  tenantId?: string;
  periodYear?: number;
  periodMonth?: number;
  type?: Receipt["type"];
};

/**
 * List receipts with optional tenant / period filters.
 */
export class ListReceipts {
  constructor(private readonly receipts: ReceiptRepository) {}

  async execute(filter: ListReceiptsFilter = {}): Promise<Receipt[]> {
    let items = await this.receipts.list();
    if (filter.tenantId) {
      items = items.filter((r) => r.tenantId === filter.tenantId);
    }
    if (filter.periodYear !== undefined) {
      items = items.filter((r) => r.periodYear === filter.periodYear);
    }
    if (filter.periodMonth !== undefined) {
      items = items.filter((r) => r.periodMonth === filter.periodMonth);
    }
    if (filter.type) {
      items = items.filter((r) => r.type === filter.type);
    }
    return items.sort((a, b) => {
      const ay = a.periodYear * 12 + a.periodMonth;
      const by = b.periodYear * 12 + b.periodMonth;
      return by - ay;
    });
  }
}
