import { describe, expect, it, vi } from "vitest";
import { CreateReceipt } from "./CreateReceipt.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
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
        details: input.details ?? null,
        createdByUserId: input.createdByUserId ?? null,
        createdAt: new Date(),
      }) satisfies Receipt,
    update: async () => null,
    list: async () => [],
    listPeriods: async () => [],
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
  reactivate: async () => tenant,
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
      reactivate: async () => inactive,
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

  it("rejects parcial without recorded abono amount", async () => {
    const useCase = new CreateReceipt(tenants, makeRepos());
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 12,
        amount: 11000,
        status: "parcial",
        details: null,
      }),
    ).rejects.toMatchObject({ code: "PARTIAL_AMOUNT_REQUIRED" });
  });

  it("rejects period before rentStartsOn", async () => {
    const lateStart: Tenant = {
      ...tenant,
      rentStartsOn: "2026-12-06",
      createdAt: new Date("2026-12-06T12:00:00.000Z"),
    };
    const repo: TenantRepository = {
      list: async () => [lateStart],
      findById: async () => lateStart,
      findBySectionApartment: async () => lateStart,
      create: async () => lateStart,
      update: async () => lateStart,
      deactivate: async () => lateStart,
      reactivate: async () => lateStart,
    };
    const useCase = new CreateReceipt(repo, makeRepos());
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 10,
        amount: 11000,
        status: "parcial",
        details: { cobro: { partialAmount: 5000 } },
      }),
    ).rejects.toMatchObject({ code: "PERIOD_BEFORE_TENANT_START" });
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
      details: null,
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
      reactivate: async () => inactive,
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

  it("allows deposito before rentStartsOn", async () => {
    const lateStart: Tenant = {
      ...tenant,
      rentStartsOn: "2026-12-01",
      createdAt: new Date("2026-12-01T12:00:00.000Z"),
    };
    const repo: TenantRepository = {
      list: async () => [lateStart],
      findById: async () => lateStart,
      findBySectionApartment: async () => lateStart,
      create: async () => lateStart,
      update: async () => lateStart,
      deactivate: async () => lateStart,
      reactivate: async () => lateStart,
    };
    const useCase = new CreateReceipt(repo, makeRepos());
    // November is before Dec occupancy start — alquiler would fail, deposito OK.
    const receipt = await useCase.execute({
      tenantId: "t1",
      type: "deposito",
      issueDate: "2026-11-20",
      periodYear: 2026,
      periodMonth: 11,
      amount: 20000,
      status: "pagado",
      details: { kind: "deposito", amounts: [20000] },
    });
    expect(receipt.type).toBe("deposito");
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-11-20",
        periodYear: 2026,
        periodMonth: 11,
        amount: 10000,
        status: "pagado",
      }),
    ).rejects.toMatchObject({ code: "PERIOD_BEFORE_TENANT_START" });
  });

  it("rejects annual alquiler outside billingMonth", async () => {
    const annual: Tenant = {
      ...tenant,
      rentRecurrence: "annual",
      billingMonth: 6,
      rentStartsOn: "2026-01-01",
    };
    const repo: TenantRepository = {
      list: async () => [annual],
      findById: async () => annual,
      findBySectionApartment: async () => annual,
      create: async () => annual,
      update: async () => annual,
      deactivate: async () => annual,
      reactivate: async () => annual,
    };
    const useCase = new CreateReceipt(repo, makeRepos());
    await expect(
      useCase.execute({
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-03-05",
        periodYear: 2026,
        periodMonth: 3,
        amount: 10000,
        status: "pagado",
      }),
    ).rejects.toMatchObject({ code: "ANNUAL_OFF_BILLING_MONTH" });
  });

  it("deposito skips period conflict and stores details", async () => {
    const existing = {
      id: "r-dep",
      number: "MR/A-1A/0012026",
      tenantId: "t1",
      type: "deposito" as const,
      issueDate: "2026-12-01",
      periodYear: 2026,
      periodMonth: 12,
      amount: 10000,
      status: "pagado" as const,
      filePath: null,
      isHistoric: false,
      details: null,
      createdByUserId: null,
      createdAt: new Date(),
    };
    const useCase = new CreateReceipt(
      tenants,
      makeRepos({
        findByTenantPeriod: async () => existing,
      }),
    );
    const receipt = await useCase.execute({
      tenantId: "t1",
      type: "deposito",
      issueDate: "2026-12-07",
      periodYear: 2026,
      periodMonth: 12,
      amount: 20000,
      status: "pagado",
      details: { kind: "deposito", amounts: [10000, 10000] },
    });
    expect(receipt.type).toBe("deposito");
    expect(receipt.amount).toBe(20000);
    expect(receipt.details).toEqual({
      kind: "deposito",
      amounts: [10000, 10000],
    });
  });

  it("refreshes ganancias ledger after alquiler cobro", async () => {
    const afterMoneyMove = vi.fn(async () => undefined);
    const useCase = new CreateReceipt(tenants, makeRepos(), afterMoneyMove);
    await useCase.execute({
      tenantId: "t1",
      type: "alquiler",
      issueDate: "2026-03-05",
      periodYear: 2026,
      periodMonth: 3,
      amount: 10000,
      status: "pagado",
    });
    expect(afterMoneyMove).toHaveBeenCalledWith(2026, 3);
  });

  it("does not refresh ganancias for deposito receipts", async () => {
    const afterMoneyMove = vi.fn(async () => undefined);
    const useCase = new CreateReceipt(tenants, makeRepos(), afterMoneyMove);
    await useCase.execute({
      tenantId: "t1",
      type: "deposito",
      issueDate: "2026-03-05",
      periodYear: 2026,
      periodMonth: 3,
      amount: 20000,
      status: "pagado",
      details: { kind: "deposito", amounts: [20000] },
    });
    expect(afterMoneyMove).not.toHaveBeenCalled();
  });
});
