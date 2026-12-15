import { describe, expect, it } from "vitest";
import { NotFoundError, ValidationError } from "../../domain/errors.js";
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
});
