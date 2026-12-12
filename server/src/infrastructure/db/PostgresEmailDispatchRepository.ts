import { and, eq } from "drizzle-orm";
import type {
  CreateEmailDispatchInput,
  EmailDispatch,
  EmailDispatchRepository,
} from "../../domain/emailDispatch.js";
import type { PaymentEmailKind } from "../../domain/paymentEmails.js";
import type { Db } from "./client.js";
import { emailDispatches } from "./schema.js";

function toDispatch(row: typeof emailDispatches.$inferSelect): EmailDispatch {
  return {
    id: row.id,
    tenantId: row.tenantId,
    kind: row.kind as PaymentEmailKind,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    toEmail: row.toEmail,
    subject: row.subject,
    status: row.status === "failed" ? "failed" : "sent",
    errorMessage: row.errorMessage ?? null,
    sentAt: row.sentAt,
  };
}

export class PostgresEmailDispatchRepository implements EmailDispatchRepository {
  constructor(private readonly db: Db["db"]) {}

  async findSent(
    tenantId: string,
    kind: PaymentEmailKind,
    periodYear: number,
    periodMonth: number,
  ): Promise<EmailDispatch | null> {
    const rows = await this.db
      .select()
      .from(emailDispatches)
      .where(
        and(
          eq(emailDispatches.tenantId, tenantId),
          eq(emailDispatches.kind, kind),
          eq(emailDispatches.periodYear, periodYear),
          eq(emailDispatches.periodMonth, periodMonth),
          eq(emailDispatches.status, "sent"),
        ),
      )
      .limit(1);
    return rows[0] ? toDispatch(rows[0]) : null;
  }

  async create(input: CreateEmailDispatchInput): Promise<EmailDispatch> {
    const rows = await this.db
      .insert(emailDispatches)
      .values({
        tenantId: input.tenantId,
        kind: input.kind,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth,
        toEmail: input.toEmail,
        subject: input.subject,
        status: input.status,
        errorMessage: input.errorMessage ?? null,
      })
      .returning();
    return toDispatch(rows[0]!);
  }
}
