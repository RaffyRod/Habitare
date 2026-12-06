import { desc, eq } from "drizzle-orm";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
  ListAuditLogsFilter,
} from "../../domain/audit.js";
import type { Db } from "./client.js";
import { auditLogs } from "./schema.js";

function toEntry(row: typeof auditLogs.$inferSelect): AuditLogEntry {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    actorUsername: row.actorUsername,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    summary: row.summary,
    metadata: row.metadata ?? null,
    createdAt: row.createdAt,
  };
}

export class PostgresAuditRepository implements AuditLogRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(input: CreateAuditLogInput): Promise<AuditLogEntry> {
    const rows = await this.db
      .insert(auditLogs)
      .values({
        actorUserId: input.actorUserId ?? null,
        actorUsername: input.actorUsername ?? null,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        summary: input.summary,
        metadata: input.metadata ?? null,
      })
      .returning();
    return toEntry(rows[0]!);
  }

  async list(filter: ListAuditLogsFilter = {}): Promise<AuditLogEntry[]> {
    const limit = Math.min(Math.max(filter.limit ?? 100, 1), 500);
    const base = this.db.select().from(auditLogs).$dynamic();

    if (filter.entityType && filter.actorUserId) {
      const rows = await base
        .where(eq(auditLogs.entityType, filter.entityType))
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit);
      return rows
        .filter((r) => r.actorUserId === filter.actorUserId)
        .map(toEntry);
    }
    if (filter.entityType) {
      const rows = await base
        .where(eq(auditLogs.entityType, filter.entityType))
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit);
      return rows.map(toEntry);
    }
    if (filter.actorUserId) {
      const rows = await base
        .where(eq(auditLogs.actorUserId, filter.actorUserId))
        .orderBy(desc(auditLogs.createdAt))
        .limit(limit);
      return rows.map(toEntry);
    }

    const rows = await base.orderBy(desc(auditLogs.createdAt)).limit(limit);
    return rows.map(toEntry);
  }
}
