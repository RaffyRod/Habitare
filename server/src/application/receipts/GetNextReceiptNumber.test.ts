import { describe, expect, it } from "vitest";
import { GetNextReceiptNumber } from "./GetNextReceiptNumber.js";
import type { ReceiptRepository } from "../../domain/receipt.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";

const tenant: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Frank Encarnacion Pérez",
  phone: null,
  rentAmount: 10000,
  paymentDay: 5,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("GetNextReceiptNumber", () => {
  it("builds MR/0012026 for first receipt of existing tenant", async () => {
    const tenants: TenantRepository = {
      list: async () => [tenant],
      findById: async (id) => (id === "t1" ? tenant : null),
      findBySectionApartment: async () => tenant,
      create: async () => tenant,
      update: async () => tenant,
      deactivate: async () => tenant,
    };
    const receipts: ReceiptRepository = {
      countByTenantId: async () => 0,
      findByTenantAndNumber: async () => null,
      findByTenantPeriod: async () => null,
      create: async () => {
        throw new Error("not used");
      },
      list: async () => [],
    };

    const useCase = new GetNextReceiptNumber(tenants, receipts, "Moreta Reyes");
    await expect(
      useCase.execute({ tenantId: "t1", year: 2026 }),
    ).resolves.toEqual({
      number: "MR/0012026",
      sequence: 1,
      initials: "MR",
    });
  });

  it("rejects missing tenant", async () => {
    const tenants: TenantRepository = {
      list: async () => [],
      findById: async () => null,
      findBySectionApartment: async () => null,
      create: async () => tenant,
      update: async () => tenant,
      deactivate: async () => tenant,
    };
    const receipts: ReceiptRepository = {
      countByTenantId: async () => 0,
      findByTenantAndNumber: async () => null,
      findByTenantPeriod: async () => null,
      create: async () => {
        throw new Error("not used");
      },
      list: async () => [],
    };

    const useCase = new GetNextReceiptNumber(tenants, receipts);
    await expect(
      useCase.execute({ tenantId: "missing", year: 2026 }),
    ).rejects.toMatchObject({ code: "TENANT_NOT_FOUND" });
  });
});
