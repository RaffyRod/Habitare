import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type {
  CreateTenantRentRateInput,
  TenantRentRate,
  TenantRentRateRepository,
} from "../../domain/tenantRentRate.js";
import type {
  CreateUnitInput,
  Unit,
  UnitRepository,
  UpdateUnitInput,
} from "../../domain/unit.js";
import { ImportTenants } from "./ImportTenants.js";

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
      rentStartsOn: input.rentStartsOn ?? new Date().toISOString().slice(0, 10),
      contractExpiresOn: input.contractExpiresOn ?? null,
      isActive: true,
      inactiveFrom: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(tenant);
    return tenant;
  }
  async update(id: string, patch: Partial<CreateTenantInput>) {
    const idx = this.rows.findIndex((t) => t.id === id);
    if (idx < 0) return null;
    const next = { ...this.rows[idx]!, ...patch, updatedAt: new Date() };
    this.rows[idx] = next as Tenant;
    return next as Tenant;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return null;
  }
  async reactivate(_id: string) {
    return null;
  }
}

class MemoryUnits implements UnitRepository {
  rows: Unit[] = [];
  async list() {
    return this.rows;
  }
  async findById(id: string) {
    return this.rows.find((u) => u.id === id) ?? null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return (
      this.rows.find(
        (u) =>
          u.section === section.trim().toUpperCase() &&
          u.apartment === apartment.trim().toUpperCase(),
      ) ?? null
    );
  }
  async create(input: CreateUnitInput): Promise<Unit> {
    const unit: Unit = {
      id: crypto.randomUUID(),
      section: input.section.trim().toUpperCase(),
      apartment: input.apartment.trim().toUpperCase(),
      notes: input.notes ?? null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(unit);
    return unit;
  }
  async update(_id: string, _input: UpdateUnitInput) {
    return null;
  }
  async delete() {
    return false;
  }
}

class MemoryRates implements TenantRentRateRepository {
  rows: TenantRentRate[] = [];
  async listByTenantId(tenantId: string) {
    return this.rows.filter((r) => r.tenantId === tenantId);
  }
  async listByTenantIds(ids: string[]) {
    return this.rows.filter((r) => ids.includes(r.tenantId));
  }
  async create(input: CreateTenantRentRateInput): Promise<TenantRentRate> {
    const row: TenantRentRate = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      amount: input.amount,
      effectiveFrom: input.effectiveFrom,
      createdAt: new Date(),
      createdByUserId: input.createdByUserId ?? null,
    };
    this.rows.push(row);
    return row;
  }
  async updateAmount(id: string, amount: number) {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return null;
    row.amount = amount;
    return row;
  }
}

class MemoryAudit implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];
  async create(input: CreateAuditLogInput) {
    const entry: AuditLogEntry = {
      id: crypto.randomUUID(),
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    };
    this.entries.push(entry);
    return entry;
  }
  async list() {
    return this.entries;
  }
}

describe("ImportTenants", () => {
  it("creates an initial rent rate for new tenants", async () => {
    const tenants = new MemoryTenants();
    const rates = new MemoryRates();
    const csv = Buffer.from(
      "seccion,apartamento,nombre,alquiler,dia de pago\nA,101,Ana,10000,5\n",
      "utf8",
    ).toString("base64");
    const useCase = new ImportTenants(
      tenants,
      new MemoryUnits(),
      new MemoryAudit(),
      rates,
    );
    const result = await useCase.execute({
      filename: "t.csv",
      contentBase64: csv,
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(result.created).toBe(1);
    expect(result.errors).toEqual([]);
    expect(rates.rows).toHaveLength(1);
    expect(rates.rows[0]?.amount).toBe(10000);
  });

  it("updates same-day rate amount on re-import rent change", async () => {
    const tenants = new MemoryTenants();
    const rates = new MemoryRates();
    const today = new Date().toISOString().slice(0, 10);
    const existing = await tenants.create({
      section: "A",
      apartment: "101",
      fullName: "Ana",
      rentAmount: 10000,
      paymentDay: 5,
      rentStartsOn: today,
    });
    await rates.create({
      tenantId: existing.id,
      amount: 10000,
      effectiveFrom: today,
    });
    const csv = Buffer.from(
      "seccion,apartamento,nombre,alquiler,dia de pago\nA,101,Ana,12000,5\n",
      "utf8",
    ).toString("base64");
    const useCase = new ImportTenants(
      tenants,
      new MemoryUnits(),
      new MemoryAudit(),
      rates,
    );
    const result = await useCase.execute({
      filename: "t.csv",
      contentBase64: csv,
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(result.updated).toBe(1);
    expect(rates.rows).toHaveLength(1);
    expect(rates.rows[0]?.amount).toBe(12000);
    expect((await tenants.findById(existing.id))?.rentAmount).toBe(12000);
  });

  it("preserves phone and expiry when re-import leaves them empty", async () => {
    const tenants = new MemoryTenants();
    const existing = await tenants.create({
      section: "A",
      apartment: "101",
      fullName: "Ana",
      phone: "8091112222",
      rentAmount: 10000,
      paymentDay: 5,
      rentStartsOn: "2026-01-01",
      contractExpiresOn: "2027-01-01",
    });
    const csv = Buffer.from(
      "seccion,apartamento,nombre,alquiler,dia de pago\nA,101,Ana Actualizada,10000,5\n",
      "utf8",
    ).toString("base64");
    const useCase = new ImportTenants(
      tenants,
      new MemoryUnits(),
      new MemoryAudit(),
      new MemoryRates(),
    );
    const result = await useCase.execute({
      filename: "t.csv",
      contentBase64: csv,
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(result.updated).toBe(1);
    const row = await tenants.findById(existing.id);
    expect(row?.fullName).toBe("Ana Actualizada");
    expect(row?.phone).toBe("8091112222");
    expect(row?.contractExpiresOn).toBe("2027-01-01");
  });

  it("sets rentStartsOn on create import", async () => {
    const tenants = new MemoryTenants();
    const csv = Buffer.from(
      "seccion,apartamento,nombre,alquiler,dia de pago\nB,202,Luis,9000,5\n",
      "utf8",
    ).toString("base64");
    const useCase = new ImportTenants(
      tenants,
      new MemoryUnits(),
      new MemoryAudit(),
      new MemoryRates(),
    );
    const result = await useCase.execute({
      filename: "t.csv",
      contentBase64: csv,
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(result.created).toBe(1);
    const row = tenants.rows[0];
    expect(row?.rentStartsOn).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it("blocks non-admin rent changes on re-import", async () => {
    const tenants = new MemoryTenants();
    const rates = new MemoryRates();
    const today = new Date().toISOString().slice(0, 10);
    const existing = await tenants.create({
      section: "A",
      apartment: "101",
      fullName: "Ana",
      rentAmount: 10000,
      paymentDay: 5,
      rentStartsOn: today,
    });
    await rates.create({
      tenantId: existing.id,
      amount: 10000,
      effectiveFrom: today,
    });
    const csv = Buffer.from(
      "seccion,apartamento,nombre,alquiler,dia de pago\nA,101,Ana,12000,5\n",
      "utf8",
    ).toString("base64");
    const useCase = new ImportTenants(
      tenants,
      new MemoryUnits(),
      new MemoryAudit(),
      rates,
    );
    const result = await useCase.execute({
      filename: "t.csv",
      contentBase64: csv,
      actorRole: "subadmin",
      actorUserId: "u2",
      actorUsername: "sub",
    });
    expect(result.updated).toBe(0);
    expect(result.errors).toHaveLength(1);
    expect(result.errors[0]?.message).toMatch(/alquiler/i);
    expect((await tenants.findById(existing.id))?.rentAmount).toBe(10000);
    expect(rates.rows[0]?.amount).toBe(10000);
  });
});
