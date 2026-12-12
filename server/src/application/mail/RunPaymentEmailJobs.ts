import { eq } from "drizzle-orm";
import type { EmailDispatchRepository } from "../../domain/emailDispatch.js";
import type { Mailer } from "../../domain/mailer.js";
import {
  formatPaymentEmail,
  listPaymentEmailCandidates,
} from "../../domain/paymentEmails.js";
import type { ReceiptRepository } from "../../domain/receipt.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";
import { NodemailerGmailMailer } from "../../infrastructure/mail/NodemailerGmailMailer.js";

export type PaymentEmailJobResult = {
  considered: number;
  sent: number;
  skipped: number;
  failed: number;
};

/**
 * Sends due-soon reminders and mora notices once per tenant+period.
 */
export class RunPaymentEmailJobs {
  constructor(
    private readonly db: Db["db"],
    private readonly tenants: TenantRepository,
    private readonly receipts: ReceiptRepository,
    private readonly dispatches: EmailDispatchRepository,
    private readonly mailerFactory?: (user: string, pass: string) => Mailer,
  ) {}

  async execute(now = new Date()): Promise<PaymentEmailJobResult> {
    const settingsRows = await this.db
      .select()
      .from(appSettings)
      .where(eq(appSettings.id, 1))
      .limit(1);
    const settings = settingsRows[0];
    if (!settings?.emailRemindersEnabled) {
      return { considered: 0, sent: 0, skipped: 0, failed: 0 };
    }
    const user = settings.adminEmail?.trim() ?? "";
    const pass = settings.gmailAppPassword?.trim() ?? "";
    if (!user || !pass) {
      return { considered: 0, sent: 0, skipped: 0, failed: 0 };
    }

    const mailer =
      this.mailerFactory?.(user, pass) ?? new NodemailerGmailMailer(user, pass);

    const [tenantList, receiptList] = await Promise.all([
      this.tenants.list(),
      this.receipts.list(),
    ]);
    const moraPercent = Number(settings.moraPercent) || 5;
    const candidates = listPaymentEmailCandidates({
      tenants: tenantList,
      receipts: receiptList,
      moraPercent,
      now,
    });

    let sent = 0;
    let skipped = 0;
    let failed = 0;

    for (const candidate of candidates) {
      const existing = await this.dispatches.findSent(
        candidate.tenantId,
        candidate.kind,
        candidate.periodYear,
        candidate.periodMonth,
      );
      if (existing) {
        skipped += 1;
        continue;
      }

      const { subject, text } = formatPaymentEmail({
        candidate,
        siteName: settings.residentialName,
        landlordPhone: settings.landlordPhone,
      });

      try {
        await mailer.send({
          from: `"${settings.residentialName}" <${user}>`,
          to: candidate.toEmail,
          subject,
          text,
        });
        await this.dispatches.create({
          tenantId: candidate.tenantId,
          kind: candidate.kind,
          periodYear: candidate.periodYear,
          periodMonth: candidate.periodMonth,
          toEmail: candidate.toEmail,
          subject,
          status: "sent",
        });
        sent += 1;
      } catch (err) {
        const message =
          err instanceof Error ? err.message.slice(0, 500) : "send failed";
        await this.dispatches.create({
          tenantId: candidate.tenantId,
          kind: candidate.kind,
          periodYear: candidate.periodYear,
          periodMonth: candidate.periodMonth,
          toEmail: candidate.toEmail,
          subject,
          status: "failed",
          errorMessage: message,
        });
        failed += 1;
      }
    }

    return {
      considered: candidates.length,
      sent,
      skipped,
      failed,
    };
  }
}
