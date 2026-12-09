import { describe, expect, it } from "vitest";
import { createReceiptBodySchema } from "./schemas.js";

const base = {
  tenantId: "c039b942-fd2e-4bc6-a3e9-a2fe7b03d9f5",
  type: "alquiler" as const,
  issueDate: "2026-09-10",
  periodYear: 2026,
  periodMonth: 9,
  amount: 9000,
};

describe("createReceiptBodySchema parcial", () => {
  it("rejects parcial without partialAmount", () => {
    const result = createReceiptBodySchema.safeParse({
      ...base,
      status: "parcial",
      details: null,
    });
    expect(result.success).toBe(false);
  });

  it("accepts parcial with cobro.partialAmount", () => {
    const result = createReceiptBodySchema.safeParse({
      ...base,
      status: "parcial",
      details: { cobro: { partialAmount: 4500 } },
    });
    expect(result.success).toBe(true);
  });
});
