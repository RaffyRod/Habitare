export type DocumentVerificationStatus = "valid" | "voided";

export type DocumentVerificationDocKind =
  "receipt" | "deposit" | "notification" | "mora";

export type DocumentVerification = {
  id: string;
  token: string;
  docKind: DocumentVerificationDocKind | string;
  docNumber: string;
  entityId: string | null;
  companyName: string;
  periodLabel: string | null;
  apartment: string | null;
  amountFormatted: string | null;
  payStatus: string | null;
  generatedAt: Date;
  printedAt: Date;
  printedByUserId: string | null;
  printedByDisplay: string;
  printedByUsername: string;
  fingerprint: string;
  status: DocumentVerificationStatus | string;
  voidedAt: Date | null;
  createdAt: Date;
};

export type CreateDocumentVerificationInput = {
  token: string;
  docKind: string;
  docNumber: string;
  entityId?: string | null;
  companyName: string;
  periodLabel?: string | null;
  apartment?: string | null;
  amountFormatted?: string | null;
  payStatus?: string | null;
  generatedAt: Date;
  printedAt: Date;
  printedByUserId?: string | null;
  printedByDisplay: string;
  printedByUsername: string;
  fingerprint: string;
};

export interface DocumentVerificationRepository {
  create(input: CreateDocumentVerificationInput): Promise<DocumentVerification>;
  findByToken(token: string): Promise<DocumentVerification | null>;
  markVoidedByEntity(
    docKind: string,
    entityId: string,
    voidedAt?: Date,
  ): Promise<number>;
}
