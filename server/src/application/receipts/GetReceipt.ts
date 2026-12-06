import { NotFoundError } from "../../domain/errors.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";

/**
 * Load one receipt by id.
 */
export class GetReceipt {
  constructor(private readonly receipts: ReceiptRepository) {}

  async execute(id: string): Promise<Receipt> {
    const receipt = await this.receipts.findById(id);
    if (!receipt) {
      throw new NotFoundError("Recibo no encontrado");
    }
    return receipt;
  }
}
