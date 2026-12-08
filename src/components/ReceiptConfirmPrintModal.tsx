import { useEffect, useMemo, useState } from "react";
import { useLocale } from "../context/LocaleContext";
import { formatRd } from "../lib/money";
import type { MessageKey } from "../i18n/messages";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  selectClassName,
} from "./ui";

const MONTH_KEYS: MessageKey[] = [
  "common.month.1",
  "common.month.2",
  "common.month.3",
  "common.month.4",
  "common.month.5",
  "common.month.6",
  "common.month.7",
  "common.month.8",
  "common.month.9",
  "common.month.10",
  "common.month.11",
  "common.month.12",
];

export type ReceiptCobroStatus = "pagado" | "parcial" | "pendiente";

export type ReceiptCobroConfirm = {
  status: ReceiptCobroStatus;
  partialAmount?: number;
  partialDate?: string;
  dueDate?: string;
  historicYear?: number;
  historicMonthIndex?: number;
};

type HistoricOption = {
  year: number;
  monthIndex: number;
  label: string;
};

type Props = {
  open: boolean;
  onClose: () => void;
  onConfirm: (result: ReceiptCobroConfirm) => void;
  tenantLabel: string;
  periodLabel: string;
  totalAmount: number;
  currentYear: number;
  currentMonthIndex: number;
  historicOptions: HistoricOption[];
  busy?: boolean;
};

/**
 * Gate before printing a mensualidad receipt: require Completo / Parcial / Pendiente.
 */
export function ReceiptConfirmPrintModal({
  open,
  onClose,
  onConfirm,
  tenantLabel,
  periodLabel,
  totalAmount,
  currentYear,
  currentMonthIndex,
  historicOptions,
  busy = false,
}: Props) {
  const { t } = useLocale();
  const [status, setStatus] = useState<ReceiptCobroStatus | null>(null);
  const [confirmPaid, setConfirmPaid] = useState(false);
  const [partialAmount, setPartialAmount] = useState(
    String(Math.max(1, Math.round(totalAmount / 2))),
  );
  const [partialDate, setPartialDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [dueDate, setDueDate] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() + 12);
    return d.toISOString().slice(0, 10);
  });
  const [historicKey, setHistoricKey] = useState("");

  useEffect(() => {
    if (!open) return;
    setStatus(null);
    setConfirmPaid(false);
    setPartialAmount(String(Math.max(1, Math.round(totalAmount / 2))));
    setPartialDate(new Date().toISOString().slice(0, 10));
    const due = new Date();
    due.setDate(due.getDate() + 12);
    setDueDate(due.toISOString().slice(0, 10));
    setHistoricKey("");
  }, [open, totalAmount]);

  const partialGot = Math.max(0, Number(partialAmount) || 0);
  const partialLeft = Math.max(0, totalAmount - partialGot);

  const canSubmit = useMemo(() => {
    if (!status || busy) return false;
    if (status === "pagado") return confirmPaid;
    if (status === "parcial") {
      return partialGot > 0 && partialGot < totalAmount;
    }
    return true;
  }, [status, busy, confirmPaid, partialGot, totalAmount]);

  const hintKey: MessageKey = !status
    ? "pages.receipt.confirmHintPick"
    : status === "pagado"
      ? confirmPaid
        ? "pages.receipt.confirmHintPaidReady"
        : "pages.receipt.confirmHintPaidCheck"
      : status === "parcial"
        ? canSubmit
          ? "pages.receipt.confirmHintPartialReady"
          : "pages.receipt.confirmHintPartialInvalid"
        : "pages.receipt.confirmHintPendingReady";

  if (!open) return null;

  function resetAndClose() {
    setStatus(null);
    setConfirmPaid(false);
    setHistoricKey("");
    onClose();
  }

  function submit() {
    if (!status || !canSubmit) return;
    const result: ReceiptCobroConfirm = { status };
    if (status === "parcial") {
      result.partialAmount = partialGot;
      result.partialDate = partialDate;
    }
    if (status === "pendiente") {
      result.dueDate = dueDate;
      if (historicKey) {
        const [y, m] = historicKey.split("-").map(Number);
        if (Number.isFinite(y) && Number.isFinite(m)) {
          result.historicYear = y;
          result.historicMonthIndex = m;
        }
      }
    }
    onConfirm(result);
  }

  const segments: Array<{
    id: ReceiptCobroStatus;
    labelKey: MessageKey;
  }> = [
    { id: "pagado", labelKey: "pages.receipt.confirmStatusComplete" },
    { id: "parcial", labelKey: "pages.receipt.confirmStatusPartial" },
    { id: "pendiente", labelKey: "pages.receipt.confirmStatusPending" },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4"
      role="presentation"
    >
      <button
        type="button"
        className="absolute inset-0 border-0 bg-[var(--green-900)]/45 backdrop-blur-[2px]"
        aria-label={t("common.close")}
        onClick={resetAndClose}
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="receipt-confirm-title"
        className="relative z-10 w-full max-w-[520px] overflow-hidden rounded-[22px] border border-[var(--line)] shadow-soft"
        style={{
          background:
            "linear-gradient(180deg, #ffffff 0%, color-mix(in srgb, var(--cream-50) 55%, #fff) 100%)",
        }}
      >
        <div
          className="border-b border-[var(--line)] px-[22px] pb-3.5 pt-5"
          style={{
            background:
              "radial-gradient(120% 80% at 0% 0%, color-mix(in srgb, var(--gold-100) 70%, transparent), transparent 55%), linear-gradient(135deg, color-mix(in srgb, var(--green-100) 65%, #fff), #fff 60%)",
          }}
        >
          <span className="inline-flex rounded-full bg-[var(--gold-100)] px-2.5 py-1 text-[0.72rem] font-bold text-[var(--green-900)]">
            {t("pages.receipt.confirmBadge")}
          </span>
          <h2
            id="receipt-confirm-title"
            className="mt-2 font-brand text-[1.55rem] font-semibold tracking-wide text-[var(--green-900)]"
          >
            {t("pages.receipt.confirmTitle")}
          </h2>
          <p className="mt-2 max-w-[36ch] text-sm text-[var(--muted)]">
            {t("pages.receipt.confirmSubtitle")}
          </p>
          <div className="mt-2.5 flex flex-wrap gap-2">
            <span className="inline-flex rounded-full bg-[rgba(6,38,28,0.06)] px-2.5 py-1.5 text-xs font-bold text-[var(--green-800)]">
              {tenantLabel}
            </span>
            <span className="inline-flex rounded-full bg-[rgba(6,38,28,0.06)] px-2.5 py-1.5 text-xs font-bold text-[var(--green-800)]">
              {periodLabel}
            </span>
            <span className="inline-flex rounded-full bg-[rgba(6,38,28,0.06)] px-2.5 py-1.5 text-xs font-bold text-[var(--green-800)]">
              {formatRd(totalAmount)}
            </span>
          </div>
        </div>

        <div className="grid gap-3.5 px-[22px] py-[18px]">
          <div>
            <p className="mb-2 text-xs font-bold tracking-wide text-[var(--muted)]">
              {t("pages.receipt.confirmStatusLabel")}
            </p>
            <div
              className="flex items-stretch gap-0 rounded-2xl border border-[var(--line)] p-1"
              style={{
                background: "color-mix(in srgb, var(--green-900) 6%, #fff)",
              }}
              role="group"
              aria-label={t("pages.receipt.confirmStatusLabel")}
            >
              {segments.map((seg) => {
                const on = status === seg.id;
                const tone =
                  seg.id === "parcial"
                    ? "bg-gradient-to-br from-[#b8923f] to-[#c9a84c] text-white shadow-[0_8px_18px_rgba(184,146,63,0.3)]"
                    : seg.id === "pendiente"
                      ? "bg-gradient-to-br from-[#6b3a2a] to-[#8a4f38] text-white shadow-[0_8px_18px_rgba(107,58,42,0.28)]"
                      : "bg-[var(--green-700)] text-white shadow-[0_8px_18px_rgba(26,107,74,0.28)]";
                return (
                  <button
                    key={seg.id}
                    type="button"
                    className={`min-w-0 flex-1 rounded-xl px-1.5 py-3 text-[0.92rem] font-extrabold transition ${
                      on
                        ? tone
                        : "bg-transparent text-[var(--muted)] hover:text-[var(--green-800)]"
                    }`}
                    aria-pressed={on}
                    onClick={() => setStatus(seg.id)}
                  >
                    {t(seg.labelKey)}
                  </button>
                );
              })}
            </div>
          </div>

          {status === "pagado" ? (
            <label
              className={`grid cursor-pointer grid-cols-[auto_1fr] items-start gap-3 rounded-2xl border p-3.5 transition ${
                confirmPaid
                  ? "border-[var(--green-700)] bg-white"
                  : "border-[var(--line)] bg-white"
              }`}
              style={
                confirmPaid
                  ? {
                      background:
                        "linear-gradient(135deg, color-mix(in srgb, var(--green-100) 70%, #fff), #fff)",
                      boxShadow:
                        "0 0 0 3px color-mix(in srgb, var(--green-700) 14%, transparent)",
                    }
                  : undefined
              }
            >
              <input
                type="checkbox"
                className="mt-0.5 h-[18px] w-[18px] accent-[var(--green-700)]"
                checked={confirmPaid}
                onChange={(e) => setConfirmPaid(e.target.checked)}
              />
              <span>
                <strong className="block text-[0.98rem] text-[var(--green-900)]">
                  {t("pages.receipt.confirmPaidCheck")}
                </strong>
                <span className="mt-1 block text-sm text-[var(--muted)]">
                  {t("pages.receipt.confirmPaidHint")}
                </span>
              </span>
            </label>
          ) : null}

          {status === "parcial" ? (
            <div
              className="grid gap-2.5 rounded-2xl border border-dashed p-3"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--gold-500) 35%, var(--line))",
                background: "color-mix(in srgb, var(--gold-100) 35%, #fff)",
              }}
            >
              <h3 className="m-0 font-brand text-[1.05rem] text-[var(--green-900)]">
                {t("pages.receipt.confirmPartialTitle")}
              </h3>
              <div className="grid gap-2.5 sm:grid-cols-2">
                <Field
                  label={t("pages.receipt.confirmPartialAmount")}
                  htmlFor="confirm-partial-amt"
                >
                  <input
                    id="confirm-partial-amt"
                    className={inputClassName()}
                    type="number"
                    min={1}
                    max={Math.max(1, totalAmount - 1)}
                    value={partialAmount}
                    onChange={(e) => setPartialAmount(e.target.value)}
                  />
                </Field>
                <Field
                  label={t("pages.receipt.confirmPartialDate")}
                  htmlFor="confirm-partial-date"
                >
                  <input
                    id="confirm-partial-date"
                    className={inputClassName()}
                    type="date"
                    value={partialDate}
                    onChange={(e) => setPartialDate(e.target.value)}
                  />
                </Field>
              </div>
              <p className="m-0 text-sm text-[var(--muted)]">
                {partialGot >= totalAmount
                  ? t("pages.receipt.confirmPartialCoversAll")
                  : t("pages.receipt.confirmPartialLeft", {
                      amount: formatRd(partialLeft),
                    })}
              </p>
            </div>
          ) : null}

          {status === "pendiente" ? (
            <div
              className="grid gap-2.5 rounded-2xl border border-dashed p-3"
              style={{
                borderColor:
                  "color-mix(in srgb, var(--gold-500) 35%, var(--line))",
                background: "color-mix(in srgb, var(--gold-100) 35%, #fff)",
              }}
            >
              <h3 className="m-0 font-brand text-[1.05rem] text-[var(--green-900)]">
                {t("pages.receipt.confirmPendingTitle")}
              </h3>
              <Field
                label={t("pages.receipt.confirmDueDate")}
                htmlFor="confirm-due-date"
              >
                <input
                  id="confirm-due-date"
                  className={inputClassName()}
                  type="date"
                  value={dueDate}
                  onChange={(e) => setDueDate(e.target.value)}
                />
              </Field>
              <Field
                label={t("pages.receipt.confirmHistoricLabel")}
                htmlFor="confirm-historic"
              >
                <select
                  id="confirm-historic"
                  className={selectClassName()}
                  value={historicKey}
                  onChange={(e) => setHistoricKey(e.target.value)}
                >
                  <option value="">
                    {t("pages.receipt.confirmHistoricKeep", {
                      period: `${t(MONTH_KEYS[currentMonthIndex] ?? "common.month.1")} ${currentYear}`,
                    })}
                  </option>
                  {historicOptions.map((opt) => (
                    <option
                      key={`${opt.year}-${opt.monthIndex}`}
                      value={`${opt.year}-${opt.monthIndex}`}
                    >
                      {opt.label}
                    </option>
                  ))}
                </select>
              </Field>
            </div>
          ) : null}

          <p className="m-0 text-sm text-[var(--muted)]">{t(hintKey)}</p>
        </div>

        <div
          className="flex justify-end gap-2.5 border-t border-[var(--line)] px-[22px] py-3.5"
          style={{
            background: "color-mix(in srgb, var(--cream-50) 80%, #fff)",
          }}
        >
          <BtnGhost type="button" onClick={resetAndClose} disabled={busy}>
            {t("common.cancel")}
          </BtnGhost>
          <BtnPrimary type="button" disabled={!canSubmit} onClick={submit}>
            {busy
              ? t("pages.receipt.saving")
              : t("pages.receipt.confirmSavePrint")}
          </BtnPrimary>
        </div>
      </div>
    </div>
  );
}
