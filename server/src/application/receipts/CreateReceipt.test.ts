import { describe, expect, it } from "vitest";
import { CreateReceipt } from "./CreateReceipt.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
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
  createdAt: new Date("2025-03-08T12:00:00.000Z"),
  updatedAt: new Date("2025-03-08T12:00:00.000Z"),
};

function makeRepos(
  overrides: Partial<ReceiptRepository> = {},
): ReceiptRepository {
  return {
    countByTenantId: async () => 0,
    findById: async () => null,
    findByNumber: async () => null,
    findByTenantAndNumber: async () => null,
    findByTenantPeriod: async () => null,
    create: async (input) =>
      ({
        id: "r1",
        number: input.number,
        tenantId: input.tenantId,
        type: input.type,
        issueDate: input.issueDate,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        amount: input.amount,
        status: input.status,
        filePath: null,
        isHistoric: input.isHistoric ?? false,
        createdByUserId: input.createdByUserId ?? null,
        createdAt: new Date(),
      }) satisfies Receipt,
    update: async () => null,
    list: async () => [],
    ...overrides,
  };
}

const tenants: TenantRepository = {
  list: async () => [tenant],
  findById: async (id) => (id === "t1" ? tenant : null),
  findBySectionApartment: async (section, apartment) =>
    section === tenant.section && apartment === tenant.apartment
      ? tenant
      : null,
  create: async () => tenant,
  update: async () => tenant,
  deactivate: async () => tenant,
};

describe("CreateReceipt", () => {
  it("saves a past-month historic receipt for an existing tenant", async () => {
    const useCase = new CreateReceipt(tenants, makeRepos());
    const receipt = await useCase.execute({
      tenantId: "t1",
      type: "alquiler",
      issueDate: "2026-12-05",
      periodYear: 2025,
      periodMonth: 11,
      amount: 10000,
      status: "pagado",
    });
    expect(receipt.number).toBe("MR/A-1A/0012026");
    expect(receipt.isHistoric).toBe(true);
    expect(receipt.periodMonth).toBe(11);
  });

  it("rejects period older than historic lookback", async () => {
    const useCase = new CreateReceipt(tenants, makeRepos());
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-12-05",
        periodYear: 2018,
        periodMonth: 1,
        amount: 10000,
        status: "pagado",
      }),
    ).rejects.toMatchObject({ code: "PERIOD_TOO_OLD" });
  });

  it("rejects period on/after baja date", async () => {
    const inactive: Tenant = {
      ...tenant,
      isActive: false,
      inactiveFrom: "2026-06-01",
    };
    const repo: TenantRepository = {
      list: async () => [inactive],
      findById: async () => inactive,
      findBySectionApartment: async () => inactive,
      create: async () => inactive,
      update: async () => inactive,
      deactivate: async () => inactive,
    };
    const useCase = new CreateReceipt(repo, makeRepos());
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-12-05",
        periodYear: 2026,
        periodMonth: 7,
        amount: 10000,
        status: "pagado",
      }),
    ).rejects.toMatchObject({ code: "TENANT_INACTIVE_FROM" });
  });

  it("rejects duplicate period and exposes existing receipt id", async () => {
    const existing = {
      id: "r-existing",
      number: "MR/A-1A/0012026",
      tenantId: "t1",
      type: "alquiler" as const,
      issueDate: "2026-12-01",
      periodYear: 2026,
      periodMonth: 12,
      amount: 10000,
      status: "pagado" as const,
      filePath: null,
      isHistoric: false,
      createdByUserId: null,
      createdAt: new Date(),
    };
    const useCase = new CreateReceipt(
      tenants,
      makeRepos({
        findByTenantPeriod: async () => existing,
      }),
    );
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 12,
        amount: 10500,
        status: "pagado",
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      details: {
        existingReceiptId: "r-existing",
        existingNumber: "MR/A-1A/0012026",
      },
    });
  });

  it("allows historic receipt before baja date", async () => {
    const inactive: Tenant = {
      ...tenant,
      isActive: false,
      inactiveFrom: "2026-06-01",
    };
    const repo: TenantRepository = {
      list: async () => [inactive],
      findById: async () => inactive,
      findBySectionApartment: async () => inactive,
      create: async () => inactive,
      update: async () => inactive,
      deactivate: async () => inactive,
    };
    const useCase = new CreateReceipt(repo, makeRepos());
    const receipt = await useCase.execute({
      tenantId: "t1",
      type: "alquiler",
      issueDate: "2026-12-05",
      periodYear: 2026,
      periodMonth: 5,
      amount: 10000,
      status: "pagado",
    });
    expect(receipt.periodMonth).toBe(5);
  });
});
