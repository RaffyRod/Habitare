import { ApiError, apiRequest } from "./api";
import type { TenantDto } from "../types/tenant";

/**
 * Thrown when the user clicks Cancel on the RENT_START_AFTER_RECEIPTS confirm
 * dialog. Callers should catch this and silently abort — do NOT show an error
 * toast, since the user intentionally dismissed the dialog.
 */
export class RentStartPatchCancelled extends Error {
  readonly code = "RENT_START_PATCH_CANCELLED";
  constructor() {
    super("Operación cancelada por el usuario");
    this.name = "RentStartPatchCancelled";
  }
}

/**
 * PATCH tenant rentStartsOn. If receipts exist before the new start, the API
 * returns 409; confirm() then retries with confirmRentStartAfterReceipts.
 * If the user dismisses the confirm dialog, throws RentStartPatchCancelled.
 */
export async function patchTenantRentStartsOn(
  token: string,
  tenantId: string,
  rentStartsOn: string | null,
  options?: {
    confirmPrompt?: string;
    confirm?: boolean;
    extraBody?: Record<string, unknown>;
  },
): Promise<TenantDto> {
  const confirm = options?.confirm === true;
  try {
    return await apiRequest<TenantDto>(`/api/tenants/${tenantId}`, {
      method: "PATCH",
      token,
      body: {
        ...(options?.extraBody ?? {}),
        rentStartsOn,
        ...(confirm ? { confirmRentStartAfterReceipts: true } : {}),
      },
    });
  } catch (err) {
    if (
      !confirm &&
      err instanceof ApiError &&
      err.status === 409 &&
      err.code === "RENT_START_AFTER_RECEIPTS"
    ) {
      const ok = window.confirm(
        options?.confirmPrompt
          ? `${err.message}\n\n${options.confirmPrompt}`
          : err.message,
      );
      if (!ok) throw new RentStartPatchCancelled();
      return patchTenantRentStartsOn(token, tenantId, rentStartsOn, {
        confirmPrompt: options?.confirmPrompt,
        extraBody: options?.extraBody,
        confirm: true,
      });
    }
    throw err;
  }
}
