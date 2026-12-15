import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import {
  ConflictError,
  ForbiddenError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { PasswordHasher } from "../../domain/security.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type {
  CreateUserInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import { ReactivateTenant } from "./ReactivateTenant.js";

const inactiveTenant: Tenant = {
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
  isActive: false,
  inactiveFrom: "2026-12-01",
  createdAt: new Date("2025-03-08T12:00:00.000Z"),
  updatedAt: new Date("2026-12-01T12:00:00.000Z"),
};

class MemoryTenants implements TenantRepository {
  private rows: Tenant[];
  constructor(seed: Tenant | Tenant[]) {
    this.rows = Array.isArray(seed) ? [...seed] : [seed];
  }
  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((t) => t.id === id) ?? null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return (
      this.rows.find(
        (t) => t.section === section && t.apartment === apartment,
      ) ?? null
    );
  }
  async create(_input: CreateTenantInput) {
    return this.rows[0]!;
  }
  async update() {
    return this.rows[0] ?? null;
  }
  async deactivate(id: string, input: DeactivateTenantInput) {
    const idx = this.rows.findIndex((t) => t.id === id);
    if (idx < 0) return null;
    this.rows[idx] = {
      ...this.rows[idx]!,
      isActive: false,
      inactiveFrom: input.inactiveFrom,
      updatedAt: new Date(),
    };
    return this.rows[idx]!;
  }
  async reactivate(id: string) {
    const idx = this.rows.findIndex((t) => t.id === id);
    if (idx < 0) return null;
    this.rows[idx] = {
      ...this.rows[idx]!,
      isActive: true,
      inactiveFrom: null,
      updatedAt: new Date(),
    };
    return this.rows[idx]!;
  }
}

class MemoryUsers implements UserRepository {
  constructor(private readonly rows: UserWithSecrets[]) {}
  async findByUsername(username: string) {
    return this.rows.find((u) => u.username === username.toLowerCase()) ?? null;
  }
  async findById(id: string) {
    const row = this.rows.find((u) => u.id === id);
    if (!row) return null;
    const { passwordHash: _, ...user } = row;
    return user;
  }
  async findByIdWithSecrets(id: string) {
    return this.rows.find((u) => u.id === id) ?? null;
  }
  async list(): Promise<User[]> {
    return this.rows.map(({ passwordHash: _, ...u }) => u);
  }
  async create(
    input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    void input;
    throw new Error("not used");
  }
  async updateProfile() {
    return null;
  }
  async count() {
    return this.rows.length;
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

const hasher: PasswordHasher = {
  hash: async (plain) => `hash:${plain}`,
  verify: async (hash, plain) => hash === `hash:${plain}`,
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

describe("ReactivateTenant", () => {
  it("reactivates an inactive tenant with admin password", async () => {
    const tenants = new MemoryTenants({ ...inactiveTenant });
    const audit = new MemoryAudit();
    const useCase = new ReactivateTenant(
      tenants,
      new MemoryUsers([admin]),
      hasher,
      audit,
    );

    const result = await useCase.execute({
      tenantId: "t1",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });

    expect(result.isActive).toBe(true);
    expect(result.inactiveFrom).toBeNull();
    expect(audit.entries[0]?.action).toBe("reactivate");
  });

  it("rejects wrong password", async () => {
    const useCase = new ReactivateTenant(
      new MemoryTenants({ ...inactiveTenant }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );

    await expect(
      useCase.execute({
        tenantId: "t1",
        adminPassword: "bad",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects operator even with valid password", async () => {
    const useCase = new ReactivateTenant(
      new MemoryTenants({ ...inactiveTenant }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        tenantId: "t1",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects already active tenant", async () => {
    const useCase = new ReactivateTenant(
      new MemoryTenants({
        ...inactiveTenant,
        isActive: true,
        inactiveFrom: null,
      }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );

    await expect(
      useCase.execute({
        tenantId: "t1",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects reactivate when another active tenant occupies the unit", async () => {
    const inactive = { ...inactiveTenant };
    const activeOccupant: Tenant = {
      ...inactiveTenant,
      id: "t2",
      fullName: "Otro Activo",
      isActive: true,
      inactiveFrom: null,
    };
    const useCase = new ReactivateTenant(
      new MemoryTenants([inactive, activeOccupant]),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );

    await expect(
      useCase.execute({
        tenantId: "t1",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
