import QRCode from "qrcode";
import { apiRequest } from "./api";
import {
  buildOfflineVerifyPayload,
  type OfflineVerifyPayloadInput,
} from "./offlineVerifyPayload";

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
  offlineText: string;
  qrDataUrl: string;
};

type CreateResponse = {
  id: string;
  token: string;
  fingerprint: string;
  offlineText: string;
  companyName: string;
  generatedAt: string;
  printedByDisplay: string;
  printedByUsername: string;
  periodLabel: string | null;
  apartment: string | null;
  amountFormatted: string | null;
  payStatus: string | null;
  docKind: string;
  docNumber: string;
  status: string;
};

async function qrFromContent(content: string): Promise<string> {
  return QRCode.toDataURL(content, {
    // Plain text scans reliably on Android Camera (data: HTML URIs often fail).
    errorCorrectionLevel: "M",
    margin: 2,
    width: 320,
    color: { dark: "#0b3d2e", light: "#ffffff" },
  });
}

function localToken(): string {
  const alphabet = "abcdefghijklmnopqrstuvwxyz0123456789";
  let out = "";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  for (let i = 0; i < 8; i += 1) {
    out += alphabet[bytes[i]! % alphabet.length];
  }
  return out;
}

async function localFingerprint(parts: string[]): Promise<string> {
  const data = new TextEncoder().encode(parts.join("|"));
  const digest = await crypto.subtle.digest("SHA-256", data);
  const hex = [...new Uint8Array(digest)]
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return hex.slice(0, 6);
}

async function resultFromPayload(
  payload: OfflineVerifyPayloadInput,
): Promise<PrintVerificationResult> {
  const offlineText = buildOfflineVerifyPayload(payload);
  return {
    token: payload.token,
    fingerprint: payload.fingerprint,
    offlineText,
    qrDataUrl: await qrFromContent(offlineText),
  };
}

/**
 * Offline-first QR: plain multi-line text the phone camera can read without Habitare.
 * (Android Camera frequently blocks data:text/html URIs, so we don't embed HTML.)
 */
export async function createPrintVerification(
  token: string | null | undefined,
  user:
    { id: string; displayName: string; username: string } | null | undefined,
  input: PrintVerificationInput,
): Promise<PrintVerificationResult | null> {
  if (!user) return null;

  const generatedAt = input.generatedAt ?? new Date().toISOString();

  if (token) {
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
            generatedAt,
          },
        },
      );

      return resultFromPayload({
        docKind: created.docKind,
        docNumber: created.docNumber,
        companyName: created.companyName,
        generatedAt: created.generatedAt,
        printedByDisplay: created.printedByDisplay,
        printedByUsername: created.printedByUsername,
        periodLabel: created.periodLabel,
        apartment: created.apartment,
        amountFormatted: created.amountFormatted,
        payStatus: created.payStatus,
        token: created.token,
        fingerprint: created.fingerprint,
      });
    } catch {
      // Fall through to pure offline QR.
    }
  }

  const localId = localToken();
  const companyName = input.companyName?.trim() || "Habitare";
  const fingerprint = await localFingerprint([
    input.docKind,
    input.docNumber,
    companyName,
    generatedAt,
    user.username,
    input.amountFormatted ?? "",
    input.payStatus ?? "",
  ]);

  return resultFromPayload({
    docKind: input.docKind,
    docNumber: input.docNumber,
    companyName,
    generatedAt,
    printedByDisplay: user.displayName,
    printedByUsername: user.username,
    periodLabel: input.periodLabel,
    apartment: input.apartment,
    amountFormatted: input.amountFormatted,
    payStatus: input.payStatus,
    token: localId,
    fingerprint,
  });
}
