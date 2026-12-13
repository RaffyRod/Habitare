import { and, asc, eq } from "drizzle-orm";
import type {
  CreateTenantDocumentInput,
  ListTenantDocumentsFilter,
  TenantDocument,
  TenantDocumentRepository,
} from "../../domain/tenantDocument.js";
import type { Db } from "./client.js";
import { tenantDocuments } from "./schema.js";

function toDocument(row: typeof tenantDocuments.$inferSelect): TenantDocument {
  return {
    id: row.id,
    tenantId: row.tenantId,
    category: row.category,
    title: row.title,
    notes: row.notes,
    originalName: row.originalName,
    mimeType: row.mimeType,
    sizeBytes: row.sizeBytes,
    relativePath: row.relativePath,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
  };
}

/** Postgres adapter for TenantDocumentRepository. */
export class PostgresTenantDocumentRepository implements TenantDocumentRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(input: CreateTenantDocumentInput): Promise<TenantDocument> {
    const rows = await this.db
      .insert(tenantDocuments)
      .values({
        ...(input.id ? { id: input.id } : {}),
        tenantId: input.tenantId,
        category: input.category,
        title: input.title,
        notes: input.notes ?? null,
        originalName: input.originalName,
        mimeType: input.mimeType,
        sizeBytes: input.sizeBytes,
        relativePath: input.relativePath,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toDocument(rows[0]!);
  }

  async findById(id: string): Promise<TenantDocument | null> {
    const rows = await this.db
      .select()
      .from(tenantDocuments)
      .where(eq(tenantDocuments.id, id))
      .limit(1);
    return rows[0] ? toDocument(rows[0]) : null;
  }

  async list(filter: ListTenantDocumentsFilter): Promise<TenantDocument[]> {
    const conditions = [eq(tenantDocuments.tenantId, filter.tenantId)];
    if (filter.category) {
      conditions.push(eq(tenantDocuments.category, filter.category));
    }
    const rows = await this.db
      .select()
      .from(tenantDocuments)
      .where(and(...conditions))
      .orderBy(asc(tenantDocuments.createdAt));
    return rows.map(toDocument);
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(tenantDocuments)
      .where(eq(tenantDocuments.id, id))
      .returning({ id: tenantDocuments.id });
    return rows.length > 0;
  }
}
