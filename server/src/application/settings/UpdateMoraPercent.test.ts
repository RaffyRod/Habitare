import { describe, expect, it } from "vitest";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserWithSecrets } from "../../domain/user.js";
import { UpdateMoraPercent } from "./UpdateMoraPercent.js";

class MemoryUsers implements UserRepository {
  constructor(private readonly user: UserWithSecrets) {}
  async findByUsername(username: string) {
    return username === this.user.username ? this.user : null;
  }
  async findById(id: string) {
    return id === this.user.id ? this.user : null;
  }
  async findByIdWithSecrets(id: string) {
    return id === this.user.id ? this.user : null;
  }
  async list() {
    return [this.user];
  }
  async create(): Promise<UserWithSecrets> {
    throw new Error("not used");
  }
  async updateProfile() {
    return null;
  }
  async count() {
    return 1;
  }
}

class OkPasswords implements PasswordHasher {
  async hash(value: string) {
    return value;
  }
  async verify(hash: string, plain: string) {
    return hash === plain;
  }
}

class MemoryAudit implements AuditLogRepository {
  rows: Array<{ entityId: string | null; summary: string }> = [];
  async create(input: {
    actorUserId: string | null;
    actorUsername: string | null;
    action: "create" | "update" | "delete" | "login" | "void";
    entityType:
      | "user"
      | "work_group"
      | "tenant"
      | "receipt"
      | "unit"
      | "maintenance"
      | "legal_expense"
      | "employee"
      | "employee_vacation"
      | "settings";
    entityId: string | null;
    summary: string;
    metadata?: Record<string, unknown> | null;
  }) {
    this.rows.push({ entityId: input.entityId, summary: input.summary });
    return {
      id: "a1",
      ...input,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    };
  }
  async list() {
    return [];
  }
}

describe("UpdateMoraPercent", () => {
  it("audits with a uuid entityId (not integer 1)", async () => {
    const actorId = "11111111-1111-1111-1111-111111111111";
    const user: UserWithSecrets = {
      id: actorId,
      username: "qa_money",
      displayName: "QA Money",
      email: null,
      role: "admin",
      isActive: true,
      permissions: [],
      passwordHash: "secret",
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    const audit = new MemoryAudit();
    let saved: string | null = null;
    const db = {
      update() {
        return {
          set(values: { moraPercent: string }) {
            saved = values.moraPercent;
            return {
              where: async () => undefined,
            };
          },
        };
      },
    };

    const useCase = new UpdateMoraPercent(
      db as never,
      new MemoryUsers(user),
      new OkPasswords(),
      audit,
    );

    const pct = await useCase.execute({
      moraPercent: 7.5,
      adminPassword: "secret",
      actorRole: "admin",
      actorUserId: actorId,
      actorUsername: "qa_money",
    });

    expect(pct).toBe(7.5);
    expect(saved).toBe("7.5");
    expect(audit.rows).toHaveLength(1);
    expect(audit.rows[0]?.entityId).toBe(actorId);
    expect(audit.rows[0]?.entityId).not.toBe("1");
  });
});
