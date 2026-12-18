import QRCode from "qrcode";
import { apiRequest, resolveApiBaseUrl } from "./api";

export type PrintVerificationInput = {
  docKind: "receipt" | "deposit" | "notification" | "mora";
  docNumber: string;
  entityId?: string | null;
  periodLabel?: string | null;
  apartment?: string | null;
  amountFormatted?: string | null;
  payStatus?: string | null;
  companyName?: string | null;
  generatedAt?: string | null;
};

export type PrintVerificationResult = {
  token: string;
  fingerprint: string;
  verifyUrl: string;
  qrDataUrl: string;
};

type CreateResponse = {
  id: string;
  token: string;
  fingerprint: string;
  verifyUrl: string;
  status: string;
};

/**
 * Registers a DB verification row and builds a small QR pointing at /v/:token.
 */
export async function createPrintVerification(
  token: string | null | undefined,
  user:
    { id: string; displayName: string; username: string } | null | undefined,
  input: PrintVerificationInput,
): Promise<PrintVerificationResult | null> {
  if (!token || !user) return null;

  try {
    const created = await apiRequest<CreateResponse>(
      "/api/document-verifications",
      {
        method: "POST",
        token,
        body: {
          docKind: input.docKind,
          docNumber: input.docNumber,
          entityId: input.entityId ?? undefined,
          periodLabel: input.periodLabel ?? undefined,
          apartment: input.apartment ?? undefined,
          amountFormatted: input.amountFormatted ?? undefined,
          payStatus: input.payStatus ?? undefined,
          companyName: input.companyName ?? undefined,
          generatedAt: input.generatedAt ?? undefined,
        },
      },
    );

    const base = resolveApiBaseUrl();
    const verifyUrl = created.verifyUrl.startsWith("http")
      ? created.verifyUrl
      : `${base}${created.verifyUrl.startsWith("/") ? "" : "/"}${created.verifyUrl}`;

    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      errorCorrectionLevel: "M",
      margin: 1,
      width: 120,
      color: { dark: "#0b3d2e", light: "#ffffff" },
    });

    return {
      token: created.token,
      fingerprint: created.fingerprint,
      verifyUrl,
      qrDataUrl,
    };
  } catch {
    // Print must still work if verification registration fails.
    return null;
  }
}
