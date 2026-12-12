import { describe, expect, it } from "vitest";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import type { Unit, UnitRepository } from "../../domain/unit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserWithSecrets } from "../../domain/user.js";
import { DeleteUnit } from "./DeleteUnit.js";

const admin: UserWithSecrets = {
  id: "u-admin",
  username: "admin",
  displayName: "Admin",
  email: null,
  role: "admin",
  isActive: true,
  permissions: [],
  passwordHash: "hash",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const unit: Unit = {
  id: "unit-1",
  section: "A",
  apartment: "1A",
  notes: "Test",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

function makeUnits(seed: Unit | null = unit): UnitRepository {
  let current = seed;
  return {
    list: async () => (current ? [current] : []),
    findById: async (id) => (current?.id === id ? current : null),
    findBySectionApartment: async () => current,
    create: async () => current!,
    update: async () => current,
    delete: async (id) => {
      if (!current || current.id !== id) return false;
      current = null;
      return true;
    },
  };
}

function makeTenants(items: Tenant[] = []): TenantRepository {
  return {
    list: async () => items,
    findById: async () => null,
    findBySectionApartment: async (section, apartment) =>
      items.find(
        (t) =>
          t.section.toUpperCase() === section.toUpperCase() &&
          t.apartment.toUpperCase() === apartment.toUpperCase(),
      ) ?? null,
    create: async () => items[0]!,
    update: async () => items[0]!,
    deactivate: async () => items[0]!,
    reactivate: async () => items[0]!,
  };
}

const users: UserRepository = {
  list: async () => [admin],
  findById: async (id) => (id === "u-admin" ? admin : null),
  findByIdWithSecrets: async (id) => (id === "u-admin" ? admin : null),
  findByUsername: async (u) => (u === "admin" ? admin : null),
  create: async () => admin,
  updateProfile: async () => admin,
  count: async () => 1,
};

const passwords: PasswordHasher = {
  hash: async (p) => p,
  verify: async (_h, p) => p === "admin123",
};

const audit: AuditLogRepository = {
  create: async (input) => ({
    id: "a1",
    actorUserId: input.actorUserId ?? null,
    actorUsername: input.actorUsername ?? null,
    action: input.action,
    entityType: input.entityType,
    entityId: input.entityId ?? null,
    summary: input.summary,
    metadata: input.metadata ?? null,
    createdAt: new Date(),
  }),
  list: async () => [],
};

describe("DeleteUnit", () => {
  it("deletes a free unit after password confirmation", async () => {
    const units = makeUnits();
    const useCase = new DeleteUnit(
      units,
      makeTenants(),
      users,
      passwords,
      audit,
    );
    await useCase.execute({
      id: "unit-1",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u-admin",
      actorUsername: "admin",
    });
    expect(await units.findById("unit-1")).toBeNull();
  });

  it("blocks delete when an active tenant occupies the unit", async () => {
    const useCase = new DeleteUnit(
      makeUnits(),
      makeTenants([
        {
          id: "t1",
          section: "A",
          apartment: "1A",
          fullName: "Frank",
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
        },
      ]),
      users,
      passwords,
      audit,
    );
    await expect(
      useCase.execute({
        id: "unit-1",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("allows delete when only an inactive tenant remains on the unit", async () => {
    const units = makeUnits({
      ...unit,
      apartment: "1B",
      section: "B",
      notes: "Disponible",
    });
    const useCase = new DeleteUnit(
      units,
      makeTenants([
        {
          id: "t-old",
          section: "B",
          apartment: "1B",
          fullName: "Ex Inquilino",
          phone: null,
          email: null,
          rentAmount: 9000,
          paymentDay: 1,
          rentRecurrence: "monthly",
          billingMonth: null,
          rentStartsOn: null,
          contractExpiresOn: null,
          isActive: false,
          inactiveFrom: "2025-01-01",
          createdAt: new Date(),
          updatedAt: new Date(),
        },
      ]),
      users,
      passwords,
      audit,
    );
    await useCase.execute({
      id: "unit-1",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u-admin",
      actorUsername: "admin",
    });
    expect(await units.findById("unit-1")).toBeNull();
  });
});
