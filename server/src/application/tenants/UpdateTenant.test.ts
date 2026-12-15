import { describe, expect, it } from "vitest";
import {
  DomainError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type {
  CreateReceiptInput,
  Receipt,
  ReceiptPeriod,
  ReceiptRepository,
  UpdateReceiptInput,
} from "../../domain/receipt.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import { UpdateTenant } from "./UpdateTenant.js";

const base: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Frank Encarnacion Pérez",
  phone: "8297084228",
  email: null,
  rentAmount: 10000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: "2027-03-08",
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date("2025-03-08T12:00:00.000Z"),
  updatedAt: new Date("2025-03-08T12:00:00.000Z"),
};

class MemoryTenants implements TenantRepository {
  constructor(private row: Tenant | null) {}
  async list() {
    return this.row ? [this.row] : [];
  }
  async findById(id: string) {
    return this.row?.id === id ? this.row : null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return this.row?.section === section && this.row.apartment === apartment
      ? this.row
      : null;
  }
  async create(_input: CreateTenantInput) {
    return this.row!;
  }
  async update(id: string, input: Partial<CreateTenantInput>) {
    if (!this.row || this.row.id !== id) return null;
    this.row = {
      ...this.row,
      ...input,
      phone: input.phone === undefined ? this.row.phone : input.phone,
      updatedAt: new Date(),
    };
    return this.row;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return this.row;
  }
  async reactivate(_id: string) {
    return this.row;
  }
}

function makeReceipts(seed: Receipt[] = []): ReceiptRepository {
  const rows = [...seed];
  return {
    countByTenantId: async (tenantId) =>
      rows.filter((r) => r.tenantId === tenantId).length,
    findById: async (id) => rows.find((r) => r.id === id) ?? null,
    findByNumber: async (number) =>
      rows.find((r) => r.number === number) ?? null,
    findByTenantAndNumber: async () => null,
    findByTenantPeriod: async () => null,
    create: async (_input: CreateReceiptInput) => rows[0]!,
    update: async (_id: string, _input: UpdateReceiptInput) => null,
    list: async () => rows,
    listPeriods: async (): Promise<ReceiptPeriod[]> => [],
  };
}

describe("UpdateTenant", () => {
  it("updates payment day without touching rent", async () => {
    const useCase = new UpdateTenant(new MemoryTenants({ ...base }));
    const tenant = await useCase.execute({
      id: "t1",
      paymentDay: 10,
    });
    expect(tenant.rentAmount).toBe(10_000);
    expect(tenant.paymentDay).toBe(10);
  });

  it("rejects rent amount changes (use adjust-rent)", async () => {
    const useCase = new UpdateTenant(new MemoryTenants({ ...base }));
    await expect(
      useCase.execute({ id: "t1", rentAmount: 11_000 }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("allows correcting rentStartsOn (occupancy start)", async () => {
    const useCase = new UpdateTenant(new MemoryTenants({ ...base }));
    const tenant = await useCase.execute({
      id: "t1",
      rentStartsOn: "2026-06-01",
    });
    expect(tenant.rentStartsOn).toBe("2026-06-01");
    expect(tenant.rentAmount).toBe(10_000);
  });

  it("rejects rentStartsOn after contract end", async () => {
    const useCase = new UpdateTenant(new MemoryTenants({ ...base }));
    await expect(
      useCase.execute({ id: "t1", rentStartsOn: "2028-01-01" }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("allows phone edit when legacy start is after expiry (dates not touched)", async () => {
    const useCase = new UpdateTenant(
      new MemoryTenants({
        ...base,
        rentStartsOn: "2028-01-01",
        contractExpiresOn: "2027-06-01",
      }),
    );
    const tenant = await useCase.execute({ id: "t1", phone: "8091112222" });
    expect(tenant.phone).toBe("8091112222");
    expect(tenant.rentStartsOn).toBe("2028-01-01");
  });

  it("warns when moving rentStartsOn after existing alquiler receipts", async () => {
    const receipts = makeReceipts([
      {
        id: "r1",
        number: "MR/A-1A/0012026",
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-11-05",
        periodYear: 2026,
        periodMonth: 11,
        amount: 10000,
        status: "pagado",
        filePath: null,
        isHistoric: false,
        details: null,
        createdByUserId: null,
        createdAt: new Date(),
      },
    ]);
    const useCase = new UpdateTenant(
      new MemoryTenants({ ...base, rentStartsOn: "2026-11-01" }),
      receipts,
    );
    await expect(
      useCase.execute({ id: "t1", rentStartsOn: "2026-12-01" }),
    ).rejects.toMatchObject({
      code: "RENT_START_AFTER_RECEIPTS",
      statusCode: 409,
    });
  });

  it("allows moving rentStartsOn after receipts when confirmed", async () => {
    const receipts = makeReceipts([
      {
        id: "r1",
        number: "MR/A-1A/0012026",
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-11-05",
        periodYear: 2026,
        periodMonth: 11,
        amount: 10000,
        status: "pagado",
        filePath: null,
        isHistoric: false,
        details: null,
        createdByUserId: null,
        createdAt: new Date(),
      },
    ]);
    const useCase = new UpdateTenant(
      new MemoryTenants({ ...base, rentStartsOn: "2026-11-01" }),
      receipts,
    );
    const tenant = await useCase.execute({
      id: "t1",
      rentStartsOn: "2026-12-01",
      confirmRentStartAfterReceipts: true,
    });
    expect(tenant.rentStartsOn).toBe("2026-12-01");
  });

  it("does not warn when only other fields change with null rentStartsOn", async () => {
    const receipts = makeReceipts([
      {
        id: "r1",
        number: "MR/A-1A/0012026",
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-11-05",
        periodYear: 2026,
        periodMonth: 11,
        amount: 10000,
        status: "pagado",
        filePath: null,
        isHistoric: false,
        details: null,
        createdByUserId: null,
        createdAt: new Date(),
      },
    ]);
    const useCase = new UpdateTenant(
      new MemoryTenants({ ...base, rentStartsOn: null }),
      receipts,
    );
    const tenant = await useCase.execute({ id: "t1", phone: "8090000000" });
    expect(tenant.phone).toBe("8090000000");
    expect(tenant.rentStartsOn).toBeNull();
  });

  it("rejects empty name", async () => {
    const useCase = new UpdateTenant(new MemoryTenants({ ...base }));
    await expect(
      useCase.execute({ id: "t1", fullName: "  " }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects missing tenant", async () => {
    const useCase = new UpdateTenant(new MemoryTenants(null));
    await expect(
      useCase.execute({ id: "missing", paymentDay: 1 }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("DomainError is available for status mapping", () => {
    expect(new DomainError("X", "y", 409).statusCode).toBe(409);
  });
});
