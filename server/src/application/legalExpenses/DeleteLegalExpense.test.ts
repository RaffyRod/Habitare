import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type {
  CreateLegalExpenseInput,
  LegalExpense,
  LegalExpenseRepository,
  UpdateLegalExpenseInput,
} from "../../domain/legalExpense.js";
import type { PasswordHasher } from "../../domain/security.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type {
  CreateUserInput,
  UpdateUserProfileInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import { DeleteLegalExpense } from "./DeleteLegalExpense.js";

const tenant: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Frank Encarnacion Pérez",
  phone: null,
  email: null,
  rentAmount: 10_000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const adminUser: UserWithSecrets = {
  id: "u-admin",
  username: "admin",
  displayName: "Admin",
  email: null,
  role: "admin",
  permissions: [],
  passwordHash: "hash-admin123",
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

class MemoryLegal implements LegalExpenseRepository {
  constructor(readonly rows: LegalExpense[]) {}
  async create(_input: CreateLegalExpenseInput): Promise<LegalExpense> {
    throw new Error("not used");
  }
  async update(_id: string, _input: UpdateLegalExpenseInput) {
    return null;
  }
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async list() {
    return [...this.rows];
  }
  async delete(id: string) {
    const i = this.rows.findIndex((r) => r.id === id);
    if (i < 0) return false;
    this.rows.splice(i, 1);
    return true;
  }
}

class MemoryTenants implements TenantRepository {
  async list() {
    return [tenant];
  }
  async findById(id: string) {
    return id === tenant.id ? tenant : null;
  }
  async findBySectionApartment() {
    return null;
  }
  async create(_input: CreateTenantInput): Promise<Tenant> {
    throw new Error("not used");
  }
  async update() {
    return null;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return null;
  }
  async reactivate(_id: string) {
    return null;
  }
}

class MemoryUsers implements UserRepository {
  async findByUsername(username: string) {
    return username === adminUser.username ? adminUser : null;
  }
  async findById(id: string) {
    return id === adminUser.id ? adminUser : null;
  }
  async findByIdWithSecrets(id: string) {
    return id === adminUser.id ? adminUser : null;
  }
  async list(): Promise<User[]> {
    return [adminUser];
  }
  async create(
    _input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    throw new Error("not used");
  }
  async updateProfile(_id: string, _input: UpdateUserProfileInput) {
    return null;
  }
  async count() {
    return 1;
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
    return [...this.entries];
  }
}

class FakeHasher implements PasswordHasher {
  async hash(raw: string) {
    return `hash-${raw}`;
  }
  async verify(hash: string, raw: string) {
    return hash === `hash-${raw}`;
  }
}

describe("DeleteLegalExpense", () => {
  function setup(rows: LegalExpense[]) {
    const legal = new MemoryLegal(rows);
    const audit = new MemoryAudit();
    const useCase = new DeleteLegalExpense(
      legal,
      new MemoryTenants(),
      new MemoryUsers(),
      new FakeHasher(),
      audit,
    );
    return { legal, audit, useCase };
  }

  const expense: LegalExpense = {
    id: "le-1",
    tenantId: tenant.id,
    kind: "abogado",
    detail: "Honorarios",
    notes: null,
    amount: 5000,
    expenseDate: "2026-03-01",
    status: "abierto",
    createdByUserId: adminUser.id,
    createdAt: new Date(),
    updatedAt: new Date(),
  };

  it("deletes after password confirmation and audits", async () => {
    const { legal, audit, useCase } = setup([expense]);
    await useCase.execute({
      id: expense.id,
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: adminUser.id,
      actorUsername: adminUser.username,
    });
    expect(legal.rows).toHaveLength(0);
    expect(audit.entries[0]?.action).toBe("delete");
    expect(audit.entries[0]?.entityType).toBe("legal_expense");
  });

  it("rejects empty password", async () => {
    const { useCase } = setup([expense]);
    await expect(
      useCase.execute({
        id: expense.id,
        adminPassword: "",
        actorRole: "admin",
        actorUserId: adminUser.id,
        actorUsername: adminUser.username,
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects wrong password", async () => {
    const { useCase } = setup([expense]);
    await expect(
      useCase.execute({
        id: expense.id,
        adminPassword: "wrong",
        actorRole: "admin",
        actorUserId: adminUser.id,
        actorUsername: adminUser.username,
      }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("rejects missing expense", async () => {
    const { useCase } = setup([]);
    await expect(
      useCase.execute({
        id: "missing",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: adminUser.id,
        actorUsername: adminUser.username,
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
