import { describe, expect, it } from "vitest";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserWithSecrets } from "../../domain/user.js";
import { UpdateReceipt } from "./UpdateReceipt.js";

const receipt: Receipt = {
  id: "r1",
  number: "MR/A-1A/0012026",
  tenantId: "t1",
  type: "alquiler",
  issueDate: "2026-12-01",
  periodYear: 2026,
  periodMonth: 12,
  amount: 10000,
  status: "pagado",
  filePath: null,
  isHistoric: false,
  details: null,
  createdByUserId: "u1",
  createdAt: new Date("2026-12-01T00:00:00Z"),
};

const admin: UserWithSecrets = {
  id: "u1",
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

function makeReceipts(
  overrides: Partial<ReceiptRepository> = {},
): ReceiptRepository {
  return {
    countByTenantId: async () => 1,
    findById: async (id) => (id === "r1" ? receipt : null),
    findByNumber: async () => null,
    findByTenantAndNumber: async () => null,
    findByTenantPeriod: async () => null,
    create: async () => receipt,
    update: async (_id, input) => ({
      ...receipt,
      ...input,
    }),
    list: async () => [receipt],
    listPeriods: async () => [
      { year: receipt.periodYear, month: receipt.periodMonth },
    ],
    ...overrides,
  };
}

const users: UserRepository = {
  list: async () => [admin],
  findById: async (id) => (id === "u1" ? admin : null),
  findByIdWithSecrets: async (id) => (id === "u1" ? admin : null),
  findByUsername: async (u) => (u === "admin" ? admin : null),
  create: async () => admin,
  updateProfile: async () => admin,
  count: async () => 1,
};

const passwords: PasswordHasher = {
  hash: async (v) => v,
  verify: async (_hash, password) => password === "admin123",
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

describe("UpdateReceipt", () => {
  it("updates amount after admin password confirmation", async () => {
    const useCase = new UpdateReceipt(makeReceipts(), users, passwords, audit);
    const updated = await useCase.execute({
      receiptId: "r1",
      type: "alquiler",
      issueDate: "2026-12-06",
      periodYear: 2026,
      periodMonth: 12,
      amount: 10500,
      status: "pagado",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(updated.amount).toBe(10500);
  });

  it("rejects wrong password", async () => {
    const useCase = new UpdateReceipt(makeReceipts(), users, passwords, audit);
    await expect(
      useCase.execute({
        receiptId: "r1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 12,
        amount: 10500,
        status: "pagado",
        adminPassword: "wrong",
        actorRole: "admin",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toThrow(/Contraseña incorrecta/);
  });

  it("rejects non-admin actors", async () => {
    const useCase = new UpdateReceipt(makeReceipts(), users, passwords, audit);
    await expect(
      useCase.execute({
        receiptId: "r1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 12,
        amount: 10500,
        status: "pagado",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toThrow(/administrador/);
  });

  it("allows super_admin to edit receipts", async () => {
    const useCase = new UpdateReceipt(makeReceipts(), users, passwords, audit);
    const updated = await useCase.execute({
      receiptId: "r1",
      type: "alquiler",
      issueDate: "2026-12-06",
      periodYear: 2026,
      periodMonth: 12,
      amount: 11000,
      status: "pagado",
      adminPassword: "admin123",
      actorRole: "super_admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(updated.amount).toBe(11000);
  });

  it("rejects switching to parcial without partial amount", async () => {
    const useCase = new UpdateReceipt(makeReceipts(), users, passwords, audit);
    await expect(
      useCase.execute({
        receiptId: "r1",
        type: "alquiler",
        issueDate: "2026-12-06",
        periodYear: 2026,
        periodMonth: 12,
        amount: 10000,
        status: "parcial",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "u1",
        actorUsername: "admin",
      }),
    ).rejects.toThrow(/parcial/i);
  });

  it("refreshes ganancias when type changes alquiler→deposito same period", async () => {
    const moves: Array<{ y: number; m: number }> = [];
    const useCase = new UpdateReceipt(
      makeReceipts(),
      users,
      passwords,
      audit,
      async (year, month) => {
        moves.push({ y: year, m: month });
      },
    );
    await useCase.execute({
      receiptId: "r1",
      type: "deposito",
      issueDate: "2026-12-06",
      periodYear: 2026,
      periodMonth: 12,
      amount: 10000,
      status: "pagado",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u1",
      actorUsername: "admin",
    });
    expect(moves).toEqual([{ y: 2026, m: 12 }]);
  });
});
