import { describe, expect, it } from "vitest";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserWithSecrets } from "../../domain/user.js";
import { VoidReceipt } from "./VoidReceipt.js";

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

const baseReceipt: Receipt = {
  id: "r1",
  number: "MR/A-1A/0072026",
  tenantId: "t1",
  type: "alquiler",
  issueDate: "2026-12-09",
  periodYear: 2026,
  periodMonth: 12,
  amount: 10500,
  status: "pagado",
  filePath: null,
  isHistoric: false,
  details: null,
  createdByUserId: "u-admin",
  createdAt: new Date(),
};

function makeReceipts(seed: Receipt = baseReceipt): ReceiptRepository {
  let current: Receipt | null = { ...seed };
  return {
    countByTenantId: async () => 1,
    findById: async (id) => (current?.id === id ? current : null),
    findByNumber: async () => current,
    findByTenantAndNumber: async () => current,
    findByTenantPeriod: async () =>
      current && current.status !== "anulado" ? current : null,
    create: async () => current!,
    update: async (_id, input) => {
      if (!current) return null;
      current = {
        ...current,
        ...input,
        details: input.details ?? current.details,
      };
      return current;
    },
    list: async () => (current ? [current] : []),
    listPeriods: async () =>
      current ? [{ year: current.periodYear, month: current.periodMonth }] : [],
  };
}

const passwords: PasswordHasher = {
  hash: async (p) => p,
  verify: async (_hash, password) => password === "admin123",
};

const users: UserRepository = {
  list: async () => [admin],
  findById: async (id) => (id === "u-admin" ? admin : null),
  findByIdWithSecrets: async (id) => (id === "u-admin" ? admin : null),
  findByUsername: async (u) => (u === "admin" ? admin : null),
  create: async () => admin,
  updateProfile: async () => admin,
  count: async () => 1,
};

function makeAudit() {
  const entries: unknown[] = [];
  const audit: AuditLogRepository = {
    create: async (input) => {
      entries.push(input);
      return {
        id: "a1",
        actorUserId: input.actorUserId ?? null,
        actorUsername: input.actorUsername ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadata: input.metadata ?? null,
        createdAt: new Date(),
      };
    },
    list: async () => [],
  };
  return { audit, entries };
}

describe("VoidReceipt", () => {
  it("voids a receipt with password and writes audit", async () => {
    const { audit, entries } = makeAudit();
    const useCase = new VoidReceipt(makeReceipts(), users, passwords, audit);
    const result = await useCase.execute({
      receiptId: "r1",
      reason: "Duplicado por error",
      adminPassword: "admin123",
      actorRole: "admin",
      actorUserId: "u-admin",
      actorUsername: "admin",
    });
    expect(result.status).toBe("anulado");
    expect((result.details as { void: { reason: string } }).void.reason).toBe(
      "Duplicado por error",
    );
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      action: "void",
      entityType: "receipt",
      actorUsername: "admin",
    });
  });

  it("rejects wrong password", async () => {
    const { audit } = makeAudit();
    const useCase = new VoidReceipt(makeReceipts(), users, passwords, audit);
    await expect(
      useCase.execute({
        receiptId: "r1",
        reason: "Error",
        adminPassword: "wrong",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toMatchObject({ code: "UNAUTHORIZED" });
  });

  it("rejects already voided receipts", async () => {
    const { audit } = makeAudit();
    const useCase = new VoidReceipt(
      makeReceipts({ ...baseReceipt, status: "anulado" }),
      users,
      passwords,
      audit,
    );
    await expect(
      useCase.execute({
        receiptId: "r1",
        reason: "Otra vez",
        adminPassword: "admin123",
        actorRole: "admin",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toMatchObject({ code: "CONFLICT" });
  });

  it("rejects non-admin roles", async () => {
    const { audit } = makeAudit();
    const useCase = new VoidReceipt(makeReceipts(), users, passwords, audit);
    await expect(
      useCase.execute({
        receiptId: "r1",
        reason: "Error",
        adminPassword: "admin123",
        actorRole: "operator",
        actorUserId: "u-admin",
        actorUsername: "admin",
      }),
    ).rejects.toMatchObject({ code: "FORBIDDEN" });
  });
});
