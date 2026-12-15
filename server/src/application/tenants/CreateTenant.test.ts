import { describe, expect, it } from "vitest";
import { ConflictError, ValidationError } from "../../domain/errors.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import { CreateTenant } from "./CreateTenant.js";

class MemoryTenants implements TenantRepository {
  rows: Tenant[] = [];
  async list() {
    return this.rows;
  }
  async findById(id: string) {
    return this.rows.find((t) => t.id === id) ?? null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return (
      this.rows.find(
        (t) =>
          t.section === section.trim().toUpperCase() &&
          t.apartment === apartment.trim().toUpperCase(),
      ) ?? null
    );
  }
  async create(input: CreateTenantInput): Promise<Tenant> {
    const tenant: Tenant = {
      id: crypto.randomUUID(),
      section: input.section.trim().toUpperCase(),
      apartment: input.apartment.trim().toUpperCase(),
      fullName: input.fullName,
      phone: input.phone ?? null,
      email: input.email ?? null,
      rentAmount: input.rentAmount,
      paymentDay: input.paymentDay,
      rentRecurrence: input.rentRecurrence ?? "monthly",
      billingMonth: input.billingMonth ?? null,
      rentStartsOn: input.rentStartsOn ?? null,
      contractExpiresOn: input.contractExpiresOn ?? null,
      isActive: true,
      inactiveFrom: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(tenant);
    return tenant;
  }
  async update() {
    return null;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return null;
  }
  async reactivate() {
    return null;
  }
}

describe("CreateTenant", () => {
  it("creates a tenant on a free unit", async () => {
    const tenants = new MemoryTenants();
    const created = await new CreateTenant(tenants).execute({
      section: "A",
      apartment: "1A",
      fullName: "Ana",
      rentAmount: 10_000,
      paymentDay: 5,
      rentStartsOn: "2026-01-01",
    });
    expect(created.id).toBeTruthy();
    expect(created.section).toBe("A");
    expect(created.apartment).toBe("1A");
  });

  it("rejects a second active tenant on the same unit", async () => {
    const tenants = new MemoryTenants();
    const useCase = new CreateTenant(tenants);
    await useCase.execute({
      section: "A",
      apartment: "4A",
      fullName: "Angelita María",
      rentAmount: 9_000,
      paymentDay: 5,
      rentStartsOn: "2026-01-01",
    });
    await expect(
      useCase.execute({
        section: "A",
        apartment: "4A",
        fullName: "Angelita Test",
        rentAmount: 9_000,
        paymentDay: 5,
        rentStartsOn: "2026-01-01",
      }),
    ).rejects.toMatchObject({
      code: "CONFLICT",
      message: expect.stringMatching(/activo/i),
    });
    expect(tenants.rows).toHaveLength(1);
  });

  it("allows create when the prior occupant is inactive", async () => {
    const tenants = new MemoryTenants();
    const prior = await tenants.create({
      section: "B",
      apartment: "2B",
      fullName: "Old",
      rentAmount: 8_000,
      paymentDay: 5,
      rentStartsOn: "2025-01-01",
    });
    prior.isActive = false;
    prior.inactiveFrom = "2026-01-01";
    const created = await new CreateTenant(tenants).execute({
      section: "B",
      apartment: "2B",
      fullName: "New",
      rentAmount: 9_000,
      paymentDay: 5,
      rentStartsOn: "2026-02-01",
    });
    expect(created.fullName).toBe("New");
    expect(tenants.rows).toHaveLength(2);
  });

  it("rejects start after contract end", async () => {
    await expect(
      new CreateTenant(new MemoryTenants()).execute({
        section: "C",
        apartment: "1C",
        fullName: "Bad",
        rentAmount: 1_000,
        paymentDay: 5,
        rentStartsOn: "2028-01-01",
        contractExpiresOn: "2027-01-01",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
