import { describe, expect, it } from "vitest";
import {
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository, AuditLogEntry } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type {
  CreateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type {
  CreateTenantRentRateInput,
  TenantRentRate,
  TenantRentRateRepository,
} from "../../domain/tenantRentRate.js";
import type {
  CreateUserInput,
  UpdateUserProfileInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import { AdjustTenantRent } from "./AdjustTenantRent.js";

const baseTenant: Tenant = {
  id: "t-1",
  section: "C",
  apartment: "3C",
  fullName: "Emily Zamora",
  phone: null,
  email: null,
  rentAmount: 10000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: "2025-11-01",
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date("2025-11-01T12:00:00Z"),
  updatedAt: new Date("2025-11-01T12:00:00Z"),
};

const admin: UserWithSecrets = {
  id: "admin-1",
  username: "admin",
  displayName: "Mariel",
  email: null,
  role: "admin",
  isActive: true,
  permissions: [],
  passwordHash: "hash:admin123",
  createdAt: new Date(),
  updatedAt: new Date(),
};

class MemoryTenants implements TenantRepository {
  constructor(private tenant: Tenant | null) {}
  async list() {
    return this.tenant ? [this.tenant] : [];
  }
  async findById(id: string) {
    return this.tenant?.id === id ? this.tenant : null;
  }
  async findBySectionApartment() {
    return null;
  }
  async create(_input: CreateTenantInput): Promise<Tenant> {
    throw new Error("not used");
  }
  async update(id: string, input: Partial<CreateTenantInput>) {
    if (!this.tenant || this.tenant.id !== id) return null;
    this.tenant = {
      ...this.tenant,
      ...input,
      updatedAt: new Date(),
    };
    return this.tenant;
  }
  async deactivate() {
    return null;
  }
  async reactivate() {
    return null;
  }
}

class MemoryRates implements TenantRentRateRepository {
  rates: TenantRentRate[] = [];
  async listByTenantId(tenantId: string) {
    return this.rates.filter((r) => r.tenantId === tenantId);
  }
  async listByTenantIds(ids: string[]) {
    return this.rates.filter((r) => ids.includes(r.tenantId));
  }
  async create(input: CreateTenantRentRateInput) {
    const row: TenantRentRate = {
      id: `r-${this.rates.length + 1}`,
      tenantId: input.tenantId,
      amount: input.amount,
      effectiveFrom: input.effectiveFrom,
      createdAt: new Date(),
      createdByUserId: input.createdByUserId ?? null,
    };
    this.rates.push(row);
    return row;
  }
  async updateAmount(id: string, amount: number) {
    const row = this.rates.find((r) => r.id === id);
    if (!row) return null;
    row.amount = amount;
    return row;
  }
}

class MemoryUsers implements UserRepository {
  constructor(private users: UserWithSecrets[]) {}
  async findByUsername(username: string) {
    return this.users.find((u) => u.username === username) ?? null;
  }
  async findById(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async findByIdWithSecrets(id: string) {
    return this.users.find((u) => u.id === id) ?? null;
  }
  async list(): Promise<User[]> {
    return this.users.map(({ passwordHash: _, ...u }) => u);
  }
  async create(
    input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    void input;
    throw new Error("not used");
  }
  async updateProfile(
    _id: string,
    _input: UpdateUserProfileInput,
  ): Promise<User | null> {
    throw new Error("not used");
  }
  async count() {
    return this.users.length;
  }
}

const hasher: PasswordHasher = {
  hash: async (plain) => `hash:${plain}`,
  verify: async (hash, plain) => hash === `hash:${plain}`,
};

class MemoryAudit implements AuditLogRepository {
  entries: AuditLogEntry[] = [];
  async create(input: Parameters<AuditLogRepository["create"]>[0]) {
    const entry: AuditLogEntry = {
      id: `a-${this.entries.length + 1}`,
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

function useCase(tenant: Tenant = { ...baseTenant }) {
  const tenants = new MemoryTenants({ ...tenant });
  const rates = new MemoryRates();
  const audit = new MemoryAudit();
  return {
    tenants,
    rates,
    audit,
    uc: new AdjustTenantRent(
      tenants,
      rates,
      new MemoryUsers([admin]),
      hasher,
      audit,
    ),
  };
}

describe("AdjustTenantRent", () => {
  it("adjusts rent with admin password and versions the rate", async () => {
    const { uc, rates, tenants, audit } = useCase();
    const result = await uc.execute({
      tenantId: "t-1",
      newRentAmount: 10500,
      effectiveDate: "2027-01-01",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    expect(result.newAmount).toBe(10500);
    expect(result.previousAmount).toBe(10000);
    expect((await tenants.findById("t-1"))?.rentAmount).toBe(10500);
    const list = await rates.listByTenantId("t-1");
    expect(list.some((r) => r.amount === 10000)).toBe(true);
    expect(
      list.some((r) => r.amount === 10500 && r.effectiveFrom === "2027-01-01"),
    ).toBe(true);
    expect(audit.entries).toHaveLength(1);
  });

  it("rejects non-admin roles", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2027-01-01",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects wrong password", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2027-01-01",
        adminPassword: "bad",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects effective date on or before current start", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2025-11-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects a second adjust not after the scheduled future rate", async () => {
    const { uc } = useCase();
    await uc.execute({
      tenantId: "t-1",
      newRentAmount: 10_500,
      effectiveDate: "2027-06-01",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 11_000,
        effectiveDate: "2027-02-14",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toThrow(/posterior al inicio de la tarifa actual \(2027-06-01\)/);
  });

  it("allows a second adjust after the previous effective date", async () => {
    const { uc, rates } = useCase();
    await uc.execute({
      tenantId: "t-1",
      newRentAmount: 10_500,
      effectiveDate: "2027-02-01",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    const second = await uc.execute({
      tenantId: "t-1",
      newRentAmount: 11_000,
      effectiveDate: "2027-03-01",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    expect(second.latestRentEffectiveFrom).toBe("2027-03-01");
    const list = await rates.listByTenantId("t-1");
    expect(list.map((r) => r.effectiveFrom).sort()).toEqual([
      "2025-11-01",
      "2027-02-01",
      "2027-03-01",
    ]);
  });

  it("allows super_admin", async () => {
    const tenants = new MemoryTenants({ ...baseTenant });
    const rates = new MemoryRates();
    const superUser = {
      ...admin,
      id: "super-1",
      username: "superadmin",
      role: "super_admin" as const,
      passwordHash: "hash:super123",
    };
    const uc = new AdjustTenantRent(
      tenants,
      rates,
      new MemoryUsers([superUser]),
      hasher,
      new MemoryAudit(),
    );
    const result = await uc.execute({
      tenantId: "t-1",
      newRentAmount: 12_000,
      effectiveDate: "2026-06-01",
      adminPassword: "super123",
      actorRole: "super_admin",
      actorUserId: "super-1",
      actorUsername: "superadmin",
    });
    expect(result.newAmount).toBe(12_000);
  });

  it("rejects subadmin and operator roles", async () => {
    const { uc } = useCase();
    for (const role of ["subadmin", "operator"] as const) {
      await expect(
        uc.execute({
          tenantId: "t-1",
          newRentAmount: 10500,
          effectiveDate: "2027-01-01",
          adminPassword: "admin123",
          actorRole: role,
          actorUserId: "admin-1",
          actorUsername: "admin",
        }),
      ).rejects.toBeInstanceOf(ForbiddenError);
    }
  });

  it("rejects empty password", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2027-01-01",
        adminPassword: "   ",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects zero or negative amount", async () => {
    const { uc } = useCase();
    for (const amount of [0, -1, Number.NaN, Number.POSITIVE_INFINITY]) {
      await expect(
        uc.execute({
          tenantId: "t-1",
          newRentAmount: amount,
          effectiveDate: "2027-01-01",
          adminPassword: "admin123",
          actorRole: "admin",
          actorUserId: "admin-1",
          actorUsername: "admin",
        }),
      ).rejects.toBeInstanceOf(ValidationError);
    }
  });

  it("rejects invalid effective date format", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "01/01/2027",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects inactive tenants", async () => {
    const { uc } = useCase({
      ...baseTenant,
      isActive: false,
      inactiveFrom: "2026-01-01",
    });
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2027-01-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects duplicate effective date", async () => {
    const { uc, rates } = useCase();
    rates.rates.push({
      id: "r-seed",
      tenantId: "t-1",
      amount: 10_000,
      effectiveFrom: "2025-11-01",
      createdAt: new Date(),
      createdByUserId: null,
    });
    rates.rates.push({
      id: "r-dup",
      tenantId: "t-1",
      amount: 10_200,
      effectiveFrom: "2026-04-01",
      createdAt: new Date(),
      createdByUserId: "admin-1",
    });
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 11_000,
        effectiveDate: "2026-04-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects actor/session mismatch", async () => {
    const { uc } = useCase();
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 10500,
        effectiveDate: "2027-01-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "other-id",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("updates rent amount but keeps occupancy rentStartsOn", async () => {
    const { uc, tenants } = useCase();
    await uc.execute({
      tenantId: "t-1",
      newRentAmount: 10_800,
      effectiveDate: "2026-09-15",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    const updated = await tenants.findById("t-1");
    expect(updated?.rentStartsOn).toBe("2025-11-01");
    expect(updated?.rentAmount).toBe(10_800);
  });

  it("rejects effective date on or before the latest rate", async () => {
    const { uc, rates } = useCase();
    rates.rates.push({
      id: "r-seed",
      tenantId: "t-1",
      amount: 10_000,
      effectiveFrom: "2025-11-01",
      createdAt: new Date(),
      createdByUserId: null,
    });
    rates.rates.push({
      id: "r-mid",
      tenantId: "t-1",
      amount: 10_500,
      effectiveFrom: "2026-06-01",
      createdAt: new Date(),
      createdByUserId: "admin-1",
    });
    await expect(
      uc.execute({
        tenantId: "t-1",
        newRentAmount: 11_000,
        effectiveDate: "2026-05-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
