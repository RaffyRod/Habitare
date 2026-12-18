import { createHash, randomBytes } from "node:crypto";
import { eq } from "drizzle-orm";
import type {
  DocumentVerification,
  DocumentVerificationRepository,
} from "../../domain/documentVerification.js";
import { ValidationError } from "../../domain/errors.js";
import type { Db } from "../../infrastructure/db/client.js";
import { appSettings } from "../../infrastructure/db/schema.js";

export type CreateDocumentVerificationCommand = {
  docKind: string;
  docNumber: string;
  entityId?: string | null;
  periodLabel?: string | null;
  apartment?: string | null;
  amountFormatted?: string | null;
  payStatus?: string | null;
  companyName?: string | null;
  generatedAt?: string | null;
  printedByUserId: string;
  printedByDisplay: string;
  printedByUsername: string;
};

function shortToken(): string {
  // Avoid leading "-" / "_" so tokens read cleanly in URLs and UI.
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  const bytes = randomBytes(8);
  let out = "";
  for (let i = 0; i < 8; i += 1) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

function fingerprintFor(parts: string[]): string {
  return createHash("sha256").update(parts.join("|")).digest("hex").slice(0, 6);
}

/**
 * Registers a print authenticity record and returns the public token.
 */
export class CreateDocumentVerification {
  constructor(
    private readonly db: Db["db"],
    private readonly verifications: DocumentVerificationRepository,
  ) {}

  async execute(
    input: CreateDocumentVerificationCommand,
  ): Promise<DocumentVerification> {
    const docKind = input.docKind.trim();
    const docNumber = input.docNumber.trim();
    if (!docKind || !docNumber) {
      throw new ValidationError("Documento incompleto para verificación");
    }
    if (!input.printedByDisplay.trim() || !input.printedByUsername.trim()) {
      throw new ValidationError("Usuario impresor requerido");
    }

    let companyName = input.companyName?.trim() ?? "";
    if (!companyName) {
      const [settings] = await this.db
        .select({
          residentialName: appSettings.residentialName,
          sidebarLabel: appSettings.sidebarLabel,
        })
        .from(appSettings)
        .where(eq(appSettings.id, 1))
        .limit(1);
      companyName =
        settings?.sidebarLabel?.trim() ||
        settings?.residentialName?.trim() ||
        "Habitare";
    }

    const now = new Date();
    const generatedAt = input.generatedAt ? new Date(input.generatedAt) : now;
    const printedAt = now;
    const token = shortToken();
    const fingerprint = fingerprintFor([
      docKind,
      docNumber,
      companyName,
      generatedAt.toISOString(),
      input.printedByUsername,
      input.amountFormatted ?? "",
      input.payStatus ?? "",
    ]);

    return this.verifications.create({
      token,
      docKind,
      docNumber,
      entityId: input.entityId ?? null,
      companyName,
      periodLabel: input.periodLabel?.trim() || null,
      apartment: input.apartment?.trim() || null,
      amountFormatted: input.amountFormatted?.trim() || null,
      payStatus: input.payStatus?.trim() || null,
      generatedAt,
      printedAt,
      printedByUserId: input.printedByUserId,
      printedByDisplay: input.printedByDisplay.trim(),
      printedByUsername: input.printedByUsername.trim(),
      fingerprint,
    });
  }
}
