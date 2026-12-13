import { describe, expect, it, vi } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type {
  CreateLegalExpenseInput,
  LegalExpense,
  LegalExpenseRepository,
  ListLegalExpensesFilter,
  UpdateLegalExpenseInput,
} from "../../domain/legalExpense.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import { CreateLegalExpense } from "./CreateLegalExpense.js";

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

class MemoryLegal implements LegalExpenseRepository {
  readonly rows: LegalExpense[] = [];
  async create(input: CreateLegalExpenseInput) {
    const row: LegalExpense = {
      id: crypto.randomUUID(),
      tenantId: input.tenantId,
      kind: input.kind,
      detail: input.detail,
      notes: input.notes ?? null,
      amount: input.amount,
      expenseDate: input.expenseDate,
      status: input.status ?? "abierto",
      createdByUserId: input.createdByUserId ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(row);
    return row;
  }
  async update(_id: string, _input: UpdateLegalExpenseInput) {
    return null;
  }
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async list(_filter?: ListLegalExpensesFilter) {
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
  constructor(private readonly rows: Tenant[]) {}
  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((t) => t.id === id) ?? null;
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

describe("CreateLegalExpense", () => {
  function setup() {
    const legal = new MemoryLegal();
    const audit = new MemoryAudit();
    const useCase = new CreateLegalExpense(
      legal,
      new MemoryTenants([tenant]),
      audit,
    );
    return { legal, audit, useCase };
  }

  it("creates expense and writes audit entry", async () => {
    const { legal, audit, useCase } = setup();
    const row = await useCase.execute({
      tenantId: tenant.id,
      kind: "abogado",
      detail: "  Honorarios demanda  ",
      notes: null,
      amount: 8500.5,
      expenseDate: "2026-03-15",
      actorRole: "admin",
      actorUserId: "u-admin",
      actorUsername: "admin",
    });

    expect(row.detail).toBe("Honorarios demanda");
    expect(row.amount).toBe(8500.5);
    expect(legal.rows).toHaveLength(1);
    expect(audit.entries[0]?.entityType).toBe("legal_expense");
    expect(audit.entries[0]?.action).toBe("create");
    expect(audit.entries[0]?.summary).toContain("Frank");
  });

  it("rejects empty detail", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        tenantId: tenant.id,
        kind: "notario",
        detail: "   ",
        amount: 100,
        expenseDate: "2026-03-01",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects negative amount", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        tenantId: tenant.id,
        kind: "demanda",
        detail: "Tasa",
        amount: -1,
        expenseDate: "2026-03-01",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("rejects missing tenant", async () => {
    const { useCase } = setup();
    await expect(
      useCase.execute({
        tenantId: "missing",
        kind: "otro",
        detail: "Varios",
        amount: 10,
        expenseDate: "2026-03-01",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(NotFoundError);
  });

  it("refreshes ganancias ledger after expense create", async () => {
    const afterMoneyMove = vi.fn(async () => undefined);
    const useCase = new CreateLegalExpense(
      new MemoryLegal(),
      new MemoryTenants([tenant]),
      new MemoryAudit(),
      afterMoneyMove,
    );
    await useCase.execute({
      tenantId: tenant.id,
      kind: "abogado",
      detail: "Honorarios",
      amount: 500,
      expenseDate: "2026-03-15",
      actorRole: "admin",
      actorUserId: "u-admin",
      actorUsername: "admin",
    });
    expect(afterMoneyMove).toHaveBeenCalledWith(2026, 3);
  });
});
