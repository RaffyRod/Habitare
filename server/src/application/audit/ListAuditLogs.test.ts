import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
  ListAuditLogsFilter,
} from "../../domain/audit.js";
import { ForbiddenError } from "../../domain/errors.js";
import { ListAuditLogs } from "./ListAuditLogs.js";

class MemoryAudit implements AuditLogRepository {
  constructor(private readonly entries: AuditLogEntry[] = []) {}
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
  async list(filter: ListAuditLogsFilter = {}) {
    let rows = [...this.entries];
    if (filter.entityType) {
      rows = rows.filter((e) => e.entityType === filter.entityType);
    }
    if (filter.actorUserId) {
      rows = rows.filter((e) => e.actorUserId === filter.actorUserId);
    }
    return rows.slice(0, filter.limit ?? 100);
  }
}

describe("ListAuditLogs", () => {
  const sample: AuditLogEntry = {
    id: "1",
    actorUserId: "admin-1",
    actorUsername: "admin",
    action: "create",
    entityType: "user",
    entityId: "u1",
    summary: "Creó usuario lperez (subadmin)",
    metadata: null,
    createdAt: new Date(),
  };

  it("returns entries for admin", async () => {
    const useCase = new ListAuditLogs(new MemoryAudit([sample]));
    const items = await useCase.execute("admin");
    expect(items).toHaveLength(1);
    expect(items[0]?.summary).toContain("lperez");
  });

  it("allows subadmin with audit.view", async () => {
    const useCase = new ListAuditLogs(new MemoryAudit([sample]));
    const items = await useCase.execute("subadmin", {}, ["audit.view"]);
    expect(items).toHaveLength(1);
  });

  it("forbids subadmin without audit.view", async () => {
    const useCase = new ListAuditLogs(new MemoryAudit([sample]));
    await expect(
      useCase.execute("subadmin", {}, ["pages.tenants"]),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
