import { useState } from "react";
import { useLocale } from "../context/LocaleContext";
import {
  buildSnoozePresets,
  formatSlotLabel,
} from "../lib/collectionReminders";

type Props = {
  onConfirm: (until: Date) => void;
  onCancel: () => void;
};

/**
 * Snooze picker for collection tray — select a preset or custom time, then Done.
 */
export function CollectionTraySnoozeSheet({ onConfirm, onCancel }: Props) {
  const { t } = useLocale();
  const presets = buildSnoozePresets();
  const [selectedId, setSelectedId] = useState<string>(presets[0]?.id ?? "2h");
  const [customTime, setCustomTime] = useState("11:00");
  const usingCustom = selectedId === "custom";

  function resolveUntil(): Date | null {
    if (usingCustom) {
      const [h, m] = customTime.split(":").map(Number);
      if (!Number.isFinite(h) || !Number.isFinite(m)) return null;
      const d = new Date();
      d.setHours(h, m, 0, 0);
      if (d.getTime() <= Date.now()) d.setDate(d.getDate() + 1);
      return d;
    }
    return presets.find((p) => p.id === selectedId)?.until ?? null;
  }

  return (
    <>
      <button
        type="button"
        className="fixed inset-0 z-[70] bg-[rgba(6,38,28,0.28)]"
        aria-label={t("common.close")}
        onClick={onCancel}
      />
      <div
        role="dialog"
        aria-labelledby="collection-snooze-title"
        data-testid="collection-snooze-sheet"
        className="fixed bottom-4 right-4 z-[71] w-[min(340px,calc(100%-1.5rem))] animate-[habitare-tray-rise_0.35s_cubic-bezier(0.2,0.8,0.2,1)_both] rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 text-[var(--ink)] shadow-[0_22px_50px_rgba(6,38,28,0.28)]"
      >
        <header className="flex items-start justify-between gap-3">
          <div>
            <h3
              id="collection-snooze-title"
              className="font-brand m-0 text-[1.35rem] font-semibold leading-tight"
            >
              {t("tray.snoozeTitle")}
            </h3>
            <p className="mt-1 text-[0.86rem] text-[var(--muted)]">
              {t("tray.snoozeHint")}
            </p>
          </div>
          <button
            type="button"
            className="flex h-8 w-8 items-center justify-center rounded-full bg-[var(--cream-100)] text-lg font-bold text-[var(--green-800)]"
            aria-label={t("common.close")}
            onClick={onCancel}
          >
            ×
          </button>
        </header>

        <div className="mt-3.5 grid gap-2">
          {presets.map((p) => {
            const selected = !usingCustom && selectedId === p.id;
            return (
              <button
                key={p.id}
                type="button"
                className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2.5 text-left text-sm font-bold text-[var(--green-900)] ${
                  selected
                    ? "border-[var(--green-700)] bg-[var(--green-100)] shadow-[inset_0_0_0_1px_var(--green-700)]"
                    : "border-[var(--line)] bg-[var(--cream-50)]"
                }`}
                onClick={() => setSelectedId(p.id)}
              >
                <span>{p.label}</span>
                {p.hint ? (
                  <small className="font-semibold text-[var(--muted)]">
                    {p.hint}
                  </small>
                ) : (
                  <small className="font-semibold text-[var(--muted)]">
                    {formatSlotLabel(p.until)}
                  </small>
                )}
              </button>
            );
          })}
        </div>

        <div className="mt-3 grid gap-2 border-t border-dashed border-[var(--line)] pt-3">
          <label
            htmlFor="collection-snooze-custom"
            className="font-brand text-[0.78rem] font-semibold uppercase tracking-wide text-[var(--ink)]"
          >
            {t("tray.snoozeCustom")}
          </label>
          <input
            id="collection-snooze-custom"
            type="time"
            value={customTime}
            className={`w-full rounded-xl border px-3 py-2.5 ${
              usingCustom
                ? "border-[var(--green-700)] bg-[var(--green-100)] shadow-[inset_0_0_0_1px_var(--green-700)]"
                : "border-[var(--line)] bg-white"
            }`}
            onFocus={() => setSelectedId("custom")}
            onChange={(e) => {
              setSelectedId("custom");
              setCustomTime(e.target.value);
            }}
          />
        </div>

        <div className="mt-3.5 flex justify-end gap-2">
          <button
            type="button"
            className="rounded-xl border border-[var(--line)] bg-transparent px-3.5 py-2.5 text-sm font-bold"
            onClick={onCancel}
          >
            {t("common.cancel")}
          </button>
          <button
            type="button"
            className="rounded-xl bg-gradient-to-br from-[var(--gold-500)] to-[var(--gold-600)] px-3.5 py-2.5 text-sm font-bold text-[var(--green-900)]"
            onClick={() => {
              const until = resolveUntil();
              if (!until) return;
              onConfirm(until);
            }}
          >
            {t("tray.snoozeReady")}
          </button>
        </div>
      </div>
    </>
  );
}
