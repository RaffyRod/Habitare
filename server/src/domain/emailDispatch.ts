import type { PaymentEmailKind } from "./paymentEmails.js";

export type EmailDispatch = {
  id: string;
  tenantId: string;
  kind: PaymentEmailKind;
  periodYear: number;
  periodMonth: number;
  toEmail: string;
  subject: string;
  status: "sent" | "failed";
  errorMessage: string | null;
  sentAt: Date;
};

export type CreateEmailDispatchInput = {
  tenantId: string;
  kind: PaymentEmailKind;
  periodYear: number;
  periodMonth: number;
  toEmail: string;
  subject: string;
  status: "sent" | "failed";
  errorMessage?: string | null;
};

export interface EmailDispatchRepository {
  findSent(
    tenantId: string,
    kind: PaymentEmailKind,
    periodYear: number,
    periodMonth: number,
  ): Promise<EmailDispatch | null>;
  create(input: CreateEmailDispatchInput): Promise<EmailDispatch>;
}
