import { and, eq, isNull } from "drizzle-orm";
import type {
  CreateDocumentVerificationInput,
  DocumentVerification,
  DocumentVerificationRepository,
} from "../../domain/documentVerification.js";
import type { Db } from "./client.js";
import { documentVerifications } from "./schema.js";

function mapRow(
  row: typeof documentVerifications.$inferSelect,
): DocumentVerification {
  return {
    id: row.id,
    token: row.token,
    docKind: row.docKind,
    docNumber: row.docNumber,
    entityId: row.entityId,
    companyName: row.companyName,
    periodLabel: row.periodLabel,
    apartment: row.apartment,
    amountFormatted: row.amountFormatted,
    payStatus: row.payStatus,
    generatedAt: row.generatedAt,
    printedAt: row.printedAt,
    printedByUserId: row.printedByUserId,
    printedByDisplay: row.printedByDisplay,
    printedByUsername: row.printedByUsername,
    fingerprint: row.fingerprint,
    status: row.status,
    voidedAt: row.voidedAt,
    createdAt: row.createdAt,
  };
}

export class PostgresDocumentVerificationRepository implements DocumentVerificationRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(
    input: CreateDocumentVerificationInput,
  ): Promise<DocumentVerification> {
    const [row] = await this.db
      .insert(documentVerifications)
      .values({
        token: input.token,
        docKind: input.docKind,
        docNumber: input.docNumber,
        entityId: input.entityId ?? null,
        companyName: input.companyName,
        periodLabel: input.periodLabel ?? null,
        apartment: input.apartment ?? null,
        amountFormatted: input.amountFormatted ?? null,
        payStatus: input.payStatus ?? null,
        generatedAt: input.generatedAt,
        printedAt: input.printedAt,
        printedByUserId: input.printedByUserId ?? null,
        printedByDisplay: input.printedByDisplay,
        printedByUsername: input.printedByUsername,
        fingerprint: input.fingerprint,
        status: "valid",
      })
      .returning();
    if (!row) throw new Error("Failed to create document verification");
    return mapRow(row);
  }

  async findByToken(token: string): Promise<DocumentVerification | null> {
    const [row] = await this.db
      .select()
      .from(documentVerifications)
      .where(eq(documentVerifications.token, token))
      .limit(1);
    return row ? mapRow(row) : null;
  }

  async markVoidedByEntity(
    docKind: string,
    entityId: string,
    voidedAt: Date = new Date(),
  ): Promise<number> {
    const rows = await this.db
      .update(documentVerifications)
      .set({ status: "voided", voidedAt })
      .where(
        and(
          eq(documentVerifications.docKind, docKind),
          eq(documentVerifications.entityId, entityId),
          isNull(documentVerifications.voidedAt),
        ),
      )
      .returning({ id: documentVerifications.id });
    return rows.length;
  }
}
