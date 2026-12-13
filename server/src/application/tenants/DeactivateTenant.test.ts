import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import {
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
import { DeactivateTenant } from "./DeactivateTenant.js";

const activeTenant: Tenant = {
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

class MemoryTenants implements TenantRepository {
  constructor(private row: Tenant) {}
  async list() {
    return [this.row];
  }
  async findById(id: string) {
    return id === this.row.id ? this.row : null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return this.row.section === section && this.row.apartment === apartment
      ? this.row
      : null;
  }
  async create(_input: CreateTenantInput) {
    return this.row;
  }
  async update() {
    return this.row;
  }
  async deactivate(id: string, input: DeactivateTenantInput) {
    if (id !== this.row.id) return null;
    this.row = {
      ...this.row,
      isActive: false,
      inactiveFrom: input.inactiveFrom,
      updatedAt: new Date(),
    };
    return this.row;
  }
  async reactivate(id: string) {
    if (id !== this.row.id) return null;
    this.row = {
      ...this.row,
      isActive: true,
      inactiveFrom: null,
      updatedAt: new Date(),
    };
    return this.row;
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

describe("DeactivateTenant", () => {
  it("deactivates with password and stop date", async () => {
    const tenants = new MemoryTenants({ ...activeTenant });
    const audit = new MemoryAudit();
    const useCase = new DeactivateTenant(
      tenants,
      new MemoryUsers([admin]),
      hasher,
      audit,
    );

    const result = await useCase.execute({
      tenantId: "t1",
      inactiveFrom: "2026-11-01",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });

    expect(result.isActive).toBe(false);
    expect(result.inactiveFrom).toBe("2026-11-01");
    expect(audit.entries[0]?.action).toBe("deactivate");
  });

  it("rejects wrong password", async () => {
    const useCase = new DeactivateTenant(
      new MemoryTenants({ ...activeTenant }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        tenantId: "t1",
        inactiveFrom: "2026-11-01",
        adminPassword: "wrong",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects operator even with tenants.deactivate-style password", async () => {
    const useCase = new DeactivateTenant(
      new MemoryTenants({ ...activeTenant }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        tenantId: "t1",
        inactiveFrom: "2026-11-01",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects stop date before alta", async () => {
    const useCase = new DeactivateTenant(
      new MemoryTenants({ ...activeTenant }),
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        tenantId: "t1",
        inactiveFrom: "2024-01-01",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("marks unit Disponible when requested", async () => {
    const tenants = new MemoryTenants({ ...activeTenant });
    const audit = new MemoryAudit();
    let unitNotes = "Unidad de Frank Encarnacion Pérez";
    const units = {
      list: async () => [],
      findById: async () => null,
      findBySectionApartment: async (section: string, apartment: string) =>
        section === "A" && apartment === "1A"
          ? {
              id: "u1",
              section: "A",
              apartment: "1A",
              notes: unitNotes,
              isActive: true,
              createdAt: new Date(),
              updatedAt: new Date(),
            }
          : null,
      create: async () => {
        throw new Error("not used");
      },
      update: async (_id: string, input: { notes?: string | null }) => {
        if (input.notes !== undefined) unitNotes = input.notes ?? "";
        return {
          id: "u1",
          section: "A",
          apartment: "1A",
          notes: unitNotes,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
      delete: async () => false,
    };
    const useCase = new DeactivateTenant(
      tenants,
      new MemoryUsers([admin]),
      hasher,
      audit,
      units,
    );
    await useCase.execute({
      tenantId: "t1",
      inactiveFrom: "2026-11-01",
      adminPassword: "admin123",
      markUnitAvailable: true,
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    expect(unitNotes).toBe("Disponible");
    expect(audit.entries[0]?.metadata).toMatchObject({
      markUnitAvailable: true,
    });
  });

  it("writes localized Available note when provided", async () => {
    const tenants = new MemoryTenants({ ...activeTenant });
    let unitNotes = "Unit of Frank";
    const units = {
      list: async () => [],
      findById: async () => null,
      findBySectionApartment: async () => ({
        id: "u1",
        section: "A",
        apartment: "1A",
        notes: unitNotes,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      }),
      create: async () => {
        throw new Error("not used");
      },
      update: async (_id: string, input: { notes?: string | null }) => {
        if (input.notes !== undefined) unitNotes = input.notes ?? "";
        return {
          id: "u1",
          section: "A",
          apartment: "1A",
          notes: unitNotes,
          isActive: true,
          createdAt: new Date(),
          updatedAt: new Date(),
        };
      },
      delete: async () => false,
    };
    const useCase = new DeactivateTenant(
      tenants,
      new MemoryUsers([admin]),
      hasher,
      new MemoryAudit(),
      units,
    );
    await useCase.execute({
      tenantId: "t1",
      inactiveFrom: "2026-11-01",
      adminPassword: "admin123",
      markUnitAvailable: true,
      availableNote: "Available",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });
    expect(unitNotes).toBe("Available");
  });
});
