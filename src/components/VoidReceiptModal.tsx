import { useEffect, useId, useState } from "react";
import { useLocale } from "../context/LocaleContext";
import { formatRd } from "../lib/money";
import { BtnGhost, Field, inputClassName } from "./ui";

export type VoidReceiptSummary = {
  id: string;
  number: string;
  tenantLabel: string;
  periodLabel: string;
  amount: number;
};

/**
 * Admin confirm dialog to void a receipt (password + reason).
 */
export function VoidReceiptModal({
  open,
  receipt,
  busy,
  error,
  onClose,
  onConfirm,
}: {
  open: boolean;
  receipt: VoidReceiptSummary | null;
  busy: boolean;
  error: string | null;
  onClose: () => void;
  onConfirm: (input: { reason: string; adminPassword: string }) => void;
}) {
  const { t } = useLocale();
  const titleId = useId();
  const [reason, setReason] = useState("");
  const [adminPassword, setAdminPassword] = useState("");

  useEffect(() => {
    if (!open) return;
    setReason("");
    setAdminPassword("");
  }, [open, receipt?.id]);

  if (!open || !receipt) return null;

  const canSubmit =
    !busy && reason.trim().length >= 3 && adminPassword.trim().length > 0;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 border-0 bg-[var(--green-900)]/55 backdrop-blur-[3px]"
        aria-label={t("common.close")}
        onClick={busy ? undefined : onClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="relative z-10 max-h-[min(90vh,44rem)] w-full max-w-[520px] overflow-y-auto rounded-[22px] border border-[var(--line)] bg-[var(--surface)] shadow-soft"
      >
        <div className="border-b border-[var(--line)] bg-[var(--surface-muted)] px-[22px] pb-3.5 pt-5">
          <span className="inline-flex rounded-full bg-[#fecaca] px-2.5 py-1 text-[0.72rem] font-extrabold text-[#7f1d1d] dark:bg-[#fecaca] dark:text-[#450a0a]">
            {t("pages.history.voidAdminOnly")}
          </span>
          <h2
            id={titleId}
            className="mt-2 font-brand text-[1.55rem] font-semibold tracking-wide text-[var(--green-900)] dark:text-[var(--cream-100)]"
          >
            {t("pages.history.voidTitle")}
          </h2>
          <p className="mt-2 max-w-[40ch] text-sm text-[var(--muted)]">
            {t("pages.history.voidSubtitle")}
          </p>
        </div>

        <div className="grid gap-3.5 px-[22px] py-[18px]">
          <div className="rounded-xl border border-[var(--line)] bg-[var(--field)] px-3.5 py-3">
            <div className="flex justify-between gap-3 text-sm">
              <span className="text-[var(--muted)]">
                {t("pages.history.voidReceiptNo")}
              </span>
              <strong>{receipt.number}</strong>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 text-sm">
              <span className="text-[var(--muted)]">
                {t("pages.history.colTenant")}
              </span>
              <strong className="text-right">{receipt.tenantLabel}</strong>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 text-sm">
              <span className="text-[var(--muted)]">
                {t("pages.history.voidPeriod")}
              </span>
              <strong>{receipt.periodLabel}</strong>
            </div>
            <div className="mt-1.5 flex justify-between gap-3 text-sm">
              <span className="text-[var(--muted)]">
                {t("pages.history.fieldAmount")}
              </span>
              <strong>{formatRd(receipt.amount)}</strong>
            </div>
          </div>

          <div className="rounded-xl border border-[color-mix(in_srgb,var(--green-700)_28%,var(--line))] bg-[color-mix(in_srgb,var(--green-700)_10%,var(--surface))] px-3.5 py-3">
            <strong className="block text-sm">
              {t("pages.history.voidImpactTitle")}
            </strong>
            <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-[var(--muted)]">
              <li>{t("pages.history.voidImpactCollected")}</li>
              <li>{t("pages.history.voidImpactBooks")}</li>
              <li>{t("pages.history.voidImpactAudit")}</li>
            </ul>
          </div>

          <Field label={t("pages.history.voidReason")} htmlFor="void-reason">
            <textarea
              id="void-reason"
              className={`${inputClassName()} min-h-[5rem] resize-y py-2.5`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder={t("pages.history.voidReasonPh")}
              required
            />
          </Field>

          <div className="grid gap-2 rounded-xl border border-[color-mix(in_srgb,#b91c1c_35%,var(--line))] bg-[color-mix(in_srgb,#fee2e2_55%,var(--surface))] px-3.5 py-3 dark:border-red-400/45 dark:bg-[color-mix(in_srgb,#7f1d1d_42%,var(--surface))]">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-extrabold text-[var(--ink)]">
                {t("pages.history.voidPasswordTitle")}
              </span>
              <span className="inline-flex rounded-full bg-[#fecaca] px-2.5 py-0.5 text-[0.72rem] font-extrabold text-[#7f1d1d] dark:bg-[#fecaca] dark:text-[#450a0a]">
                {t("pages.history.voidRequired")}
              </span>
            </div>
            <p className="m-0 text-sm leading-relaxed text-[var(--ink)]/85">
              {t("pages.history.voidPasswordHint")}
            </p>
            <Field
              label={t("pages.history.voidPasswordLabel")}
              htmlFor="void-admin-pass"
            >
              <input
                id="void-admin-pass"
                type="password"
                autoComplete="current-password"
                className={inputClassName()}
                value={adminPassword}
                onChange={(e) => setAdminPassword(e.target.value)}
                required
              />
            </Field>
          </div>

          {error ? (
            <p
              className="m-0 text-sm font-semibold text-red-700 dark:text-red-300"
              role="alert"
            >
              {error}
            </p>
          ) : null}
        </div>

        <div className="flex justify-end gap-2.5 border-t border-[var(--line)] bg-[var(--surface-muted)] px-[22px] py-3.5">
          <BtnGhost type="button" onClick={onClose} disabled={busy}>
            {t("common.cancel")}
          </BtnGhost>
          <button
            type="button"
            disabled={!canSubmit}
            className="rounded-xl bg-[#b91c1c] px-4 py-2.5 text-sm font-bold text-white enabled:hover:bg-[#991b1b] disabled:cursor-not-allowed disabled:bg-[color-mix(in_srgb,#b91c1c_38%,var(--surface))] disabled:text-[color-mix(in_srgb,#fff_70%,transparent)] disabled:opacity-100 dark:enabled:bg-red-600 dark:enabled:hover:bg-red-500"
            onClick={() =>
              onConfirm({
                reason: reason.trim(),
                adminPassword,
              })
            }
          >
            {busy ? t("pages.history.voiding") : t("pages.history.voidConfirm")}
          </button>
        </div>
      </div>
    </div>
  );
}
