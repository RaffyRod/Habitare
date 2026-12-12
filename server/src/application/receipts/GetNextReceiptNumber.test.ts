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
  email: null,
  rentAmount: 10000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function emptyReceipts(
  overrides: Partial<ReceiptRepository> = {},
): ReceiptRepository {
  return {
    countByTenantId: async () => 0,
    findById: async () => null,
    findByNumber: async () => null,
    findByTenantAndNumber: async () => null,
    findByTenantPeriod: async () => null,
    create: async () => {
      throw new Error("not used");
    },
    update: async () => null,
    list: async () => [],
    listPeriods: async () => [],
    ...overrides,
  };
}

describe("GetNextReceiptNumber", () => {
  it("builds MR/A-1A/0012026 for first receipt of tenant", async () => {
    const tenants: TenantRepository = {
      list: async () => [tenant],
      findById: async (id) => (id === "t1" ? tenant : null),
      findBySectionApartment: async () => tenant,
      create: async () => tenant,
      update: async () => tenant,
      deactivate: async () => tenant,
      reactivate: async () => tenant,
    };

    const useCase = new GetNextReceiptNumber(
      tenants,
      emptyReceipts(),
      "Moreta Reyes",
    );
    await expect(
      useCase.execute({ tenantId: "t1", year: 2026 }),
    ).resolves.toEqual({
      number: "MR/A-1A/0012026",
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
      reactivate: async () => tenant,
    };

    const useCase = new GetNextReceiptNumber(tenants, emptyReceipts());
    await expect(
      useCase.execute({ tenantId: "missing", year: 2026 }),
    ).rejects.toMatchObject({ code: "TENANT_NOT_FOUND" });
  });
});
