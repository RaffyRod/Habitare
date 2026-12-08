import { useCallback, useEffect, useMemo, useState } from "react";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  Modal,
  MoneyInput,
  inputClassName,
  selectClassName,
} from "./ui";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { formatRd } from "../lib/money";
import type { TenantDto } from "../types/tenant";

export type LegalExpenseKind =
  "abogado" | "notario" | "demanda" | "alguacil" | "otro";

export type LegalExpenseStatus =
  "abierto" | "en_proceso" | "pagado" | "cerrado";

export type LegalExpenseDto = {
  id: string;
  tenantId: string;
  kind: LegalExpenseKind;
  detail: string;
  notes: string | null;
  amount: number;
  expenseDate: string;
  status: LegalExpenseStatus;
  createdAt: string;
  updatedAt: string;
};

const KIND_KEYS: Record<LegalExpenseKind, MessageKey> = {
  abogado: "legal.kind.abogado",
  notario: "legal.kind.notario",
  demanda: "legal.kind.demanda",
  alguacil: "legal.kind.alguacil",
  otro: "legal.kind.otro",
};

const STATUS_KEYS: Record<LegalExpenseStatus, MessageKey> = {
  abierto: "legal.status.abierto",
  en_proceso: "legal.status.en_proceso",
  pagado: "legal.status.pagado",
  cerrado: "legal.status.cerrado",
};

type Props = {
  token: string;
  tenants: TenantDto[];
  canCreate: boolean;
  canDelete: boolean;
  /** When true, focus the composer (e.g. CTA from page header). */
  openComposerSignal?: number;
  onCountChange?: (count: number) => void;
};

function emptyForm(tenants: TenantDto[]) {
  const now = new Date();
  return {
    tenantId: tenants[0]?.id ?? "",
    kind: "abogado" as LegalExpenseKind,
    detail: "",
    notes: "",
    amount: "0",
    expenseDate: now.toISOString().slice(0, 10),
    status: "abierto" as LegalExpenseStatus,
  };
}

function formatShortDate(iso: string): string {
  const d = new Date(`${iso}T12:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString("es-DO", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function statusTone(status: LegalExpenseStatus): string {
  if (status === "pagado" || status === "cerrado") {
    return "bg-[color-mix(in_srgb,var(--green-100)_70%,white)] text-[var(--green-800)] dark:bg-[color-mix(in_srgb,var(--green-700)_35%,transparent)] dark:text-[var(--cream-100)]";
  }
  if (status === "abierto") {
    return "bg-[color-mix(in_srgb,#c9a227_18%,white)] text-[var(--green-900)] dark:bg-[color-mix(in_srgb,#c9a227_22%,transparent)] dark:text-[var(--gold-100)]";
  }
  return "bg-[color-mix(in_srgb,var(--muted)_14%,white)] text-[var(--ink)] dark:bg-white/10 dark:text-[var(--cream-100)]";
}

/**
 * Gastos legales por inquilino — list + composer + delete with admin password.
 */
export function LegalExpensesPanel({
  token,
  tenants,
  canCreate,
  canDelete,
  openComposerSignal = 0,
  onCountChange,
}: Props) {
  const { t } = useLocale();
  const toast = useToast();
  const activeTenants = useMemo(
    () => tenants.filter((t) => t.isActive),
    [tenants],
  );

  const [items, setItems] = useState<LegalExpenseDto[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState(() => emptyForm([]));
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showComposer, setShowComposer] = useState(true);
  const [deleteTarget, setDeleteTarget] = useState<LegalExpenseDto | null>(
    null,
  );
  const [deletePassword, setDeletePassword] = useState("");
  const [deleteBusy, setDeleteBusy] = useState(false);

  const load = useCallback(async () => {
    const data = await apiRequest<{ items: LegalExpenseDto[] }>(
      "/api/legal-expenses",
      { token },
    );
    setItems(data.items);
    onCountChange?.(data.items.length);
  }, [token, onCountChange]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  useEffect(() => {
    setForm((prev) =>
      prev.tenantId
        ? prev
        : { ...emptyForm(activeTenants), tenantId: activeTenants[0]?.id ?? "" },
    );
  }, [activeTenants]);

  useEffect(() => {
    if (openComposerSignal > 0) {
      setShowComposer(true);
      setEditingId(null);
      setForm(emptyForm(activeTenants));
    }
  }, [openComposerSignal, activeTenants]);

  const now = new Date();
  const monthKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
  const thisMonthTotal = items
    .filter((i) => i.expenseDate.startsWith(monthKey))
    .reduce((sum, i) => sum + i.amount, 0);
  const openCases = items.filter(
    (i) => i.status === "abierto" || i.status === "en_proceso",
  ).length;
  const tenantCount = new Set(items.map((i) => i.tenantId)).size;

  function tenantLabel(tenantId: string): string {
    const match = tenants.find((x) => x.id === tenantId);
    return match
      ? `${match.fullName} · ${match.apartment}`
      : t("common.tenant");
  }

  function startEdit(row: LegalExpenseDto) {
    setEditingId(row.id);
    setShowComposer(true);
    setForm({
      tenantId: row.tenantId,
      kind: row.kind,
      detail: row.detail,
      notes: row.notes ?? "",
      amount: String(row.amount),
      expenseDate: row.expenseDate,
      status: row.status,
    });
  }

  function resetComposer() {
    setEditingId(null);
    setForm(emptyForm(activeTenants));
    setError(null);
  }

  async function saveExpense() {
    if (!canCreate) return;
    setBusy(true);
    setError(null);
    const amount = Number(form.amount);
    const body = {
      tenantId: form.tenantId,
      kind: form.kind,
      detail: form.detail.trim(),
      notes: form.notes.trim() || null,
      amount: Number.isFinite(amount) ? amount : 0,
      expenseDate: form.expenseDate,
      status: form.status,
    };
    if (editingId) {
      await apiRequest(`/api/legal-expenses/${editingId}`, {
        method: "PATCH",
        token,
        body,
      });
      toast.success(t("legal.toastUpdated"));
    } else {
      await apiRequest("/api/legal-expenses", {
        method: "POST",
        token,
        body,
      });
      toast.success(t("legal.toastCreated"));
    }
    resetComposer();
    await load();
    setBusy(false);
  }

  async function confirmDelete() {
    if (!deleteTarget || !canDelete) return;
    setDeleteBusy(true);
    setError(null);
    await apiRequest(`/api/legal-expenses/${deleteTarget.id}`, {
      method: "DELETE",
      token,
      body: { adminPassword: deletePassword },
    });
    toast.success(t("legal.toastDeleted"));
    setDeleteTarget(null);
    setDeletePassword("");
    if (editingId === deleteTarget.id) resetComposer();
    await load();
    setDeleteBusy(false);
  }

  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {[
          [t("legal.thisMonth"), formatRd(thisMonthTotal)],
          [t("legal.openCases"), String(openCases)],
          [t("legal.statTenants"), String(tenantCount)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[var(--line)] bg-white px-4 py-3 dark:bg-[#101a16]"
          >
            <p className="m-0 text-[0.7rem] font-extrabold tracking-wider text-[var(--muted)] uppercase">
              {label}
            </p>
            <p className="font-brand m-0 mt-1 text-2xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {value}
            </p>
          </div>
        ))}
      </div>

      {error ? (
        <p className="text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="space-y-3">
        {items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[var(--line)] px-4 py-10 text-center">
            <p className="font-brand m-0 text-xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {t("legal.empty")}
            </p>
            <p className="mt-1 text-sm text-[var(--muted)]">
              {t("legal.emptyHint")}
            </p>
          </div>
        ) : (
          items.map((row) => (
            <article
              key={row.id}
              className="flex flex-wrap items-start justify-between gap-4 rounded-2xl border border-[var(--line)] bg-white px-4 py-4 shadow-[0_10px_28px_rgba(6,38,28,0.06)] dark:bg-[#101a16] dark:shadow-none"
            >
              <div className="min-w-0 flex-1">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-[color-mix(in_srgb,var(--green-100)_80%,white)] px-3 py-1 text-xs font-extrabold text-[var(--green-800)] dark:bg-[color-mix(in_srgb,var(--green-700)_40%,transparent)] dark:text-[var(--cream-100)]">
                    {tenantLabel(row.tenantId)}
                  </span>
                  <span className="rounded-full border border-[var(--line)] px-2.5 py-1 text-xs font-bold text-[var(--muted)]">
                    {t(KIND_KEYS[row.kind])}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusTone(row.status)}`}
                  >
                    {t(STATUS_KEYS[row.status])}
                  </span>
                </div>
                <h3 className="font-brand m-0 text-xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                  {row.detail}
                </h3>
                <p className="mt-1 text-sm text-[var(--muted)]">
                  {formatShortDate(row.expenseDate)}
                </p>
              </div>
              <div className="flex flex-col items-end gap-2">
                <p className="m-0 text-lg font-extrabold tabular-nums text-[var(--green-900)] dark:text-[var(--cream-100)]">
                  {formatRd(row.amount)}
                </p>
                <div className="flex flex-wrap justify-end gap-2">
                  {canCreate ? (
                    <BtnGhost
                      type="button"
                      className="text-xs"
                      disabled={busy}
                      onClick={() => startEdit(row)}
                    >
                      {t("pages.history.actionEdit")}
                    </BtnGhost>
                  ) : null}
                  {canDelete ? (
                    <BtnGhost
                      type="button"
                      className="text-xs text-red-700 dark:text-red-300"
                      disabled={busy}
                      onClick={() => {
                        setDeleteTarget(row);
                        setDeletePassword("");
                        setError(null);
                      }}
                    >
                      {t("pages.investment.delete")}
                    </BtnGhost>
                  ) : null}
                </div>
              </div>
            </article>
          ))
        )}
      </div>

      {canCreate && showComposer ? (
        <section className="rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--green-100)_35%,white)] p-4 dark:bg-[color-mix(in_srgb,var(--green-800)_28%,#0d1512)]">
          <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
            <div>
              <p className="m-0 text-[0.72rem] font-extrabold tracking-wider text-[var(--gold-600)] uppercase">
                {editingId
                  ? t("legal.editTitle")
                  : t("pages.investment.newLegal")}
              </p>
              <h3 className="font-brand m-0 mt-1 text-xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                {t("legal.registerByTenant")}
              </h3>
            </div>
            <div className="flex flex-wrap gap-2">
              {editingId ? (
                <BtnGhost type="button" disabled={busy} onClick={resetComposer}>
                  {t("legal.cancelEdit")}
                </BtnGhost>
              ) : null}
              <BtnPrimary
                type="button"
                disabled={busy || !form.tenantId || !form.detail.trim()}
                onClick={() => {
                  void saveExpense().catch((err: Error) => {
                    setError(err.message);
                    toast.error(err.message);
                    setBusy(false);
                  });
                }}
              >
                {busy
                  ? t("common.saving")
                  : editingId
                    ? t("common.save")
                    : t("legal.saveExpense")}
              </BtnPrimary>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <Field label={t("common.tenant")} htmlFor="legal-tenant">
              <select
                id="legal-tenant"
                className={selectClassName()}
                value={form.tenantId}
                onChange={(e) =>
                  setForm((p) => ({ ...p, tenantId: e.target.value }))
                }
              >
                {activeTenants.length === 0 ? (
                  <option value="">
                    {t("pages.notifications.noActiveTenants")}
                  </option>
                ) : (
                  activeTenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} · {t.apartment}
                    </option>
                  ))
                )}
              </select>
            </Field>
            <Field label={t("common.type")} htmlFor="legal-kind">
              <select
                id="legal-kind"
                className={selectClassName()}
                value={form.kind}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    kind: e.target.value as LegalExpenseKind,
                  }))
                }
              >
                {(Object.keys(KIND_KEYS) as LegalExpenseKind[]).map((k) => (
                  <option key={k} value={k}>
                    {t(KIND_KEYS[k])}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("legal.fieldAmount")} htmlFor="legal-amount">
              <MoneyInput
                id="legal-amount"
                value={form.amount}
                onChange={(v) => setForm((p) => ({ ...p, amount: v }))}
              />
            </Field>
            <Field label={t("common.date")} htmlFor="legal-date">
              <input
                id="legal-date"
                type="date"
                className={inputClassName()}
                value={form.expenseDate}
                onChange={(e) =>
                  setForm((p) => ({ ...p, expenseDate: e.target.value }))
                }
              />
            </Field>
            <Field label={t("common.status")} htmlFor="legal-status">
              <select
                id="legal-status"
                className={selectClassName()}
                value={form.status}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    status: e.target.value as LegalExpenseStatus,
                  }))
                }
              >
                {(Object.keys(STATUS_KEYS) as LegalExpenseStatus[]).map((s) => (
                  <option key={s} value={s}>
                    {t(STATUS_KEYS[s])}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("legal.fieldDetail")} htmlFor="legal-detail">
              <input
                id="legal-detail"
                className={inputClassName()}
                value={form.detail}
                placeholder={t("legal.detailPlaceholder")}
                onChange={(e) =>
                  setForm((p) => ({ ...p, detail: e.target.value }))
                }
              />
            </Field>
          </div>
          <div className="mt-3">
            <Field label={t("legal.fieldNotesOpt")} htmlFor="legal-notes">
              <textarea
                id="legal-notes"
                rows={2}
                className={`${inputClassName()} h-auto min-h-[4.5rem] py-2 leading-snug`}
                value={form.notes}
                onChange={(e) =>
                  setForm((p) => ({ ...p, notes: e.target.value }))
                }
              />
            </Field>
          </div>
        </section>
      ) : null}

      <Modal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget
            ? t("legal.deleteTitle", { detail: deleteTarget.detail })
            : t("legal.deleteExpenseTitle")
        }
        onClose={() => {
          if (deleteBusy) return;
          setDeleteTarget(null);
          setDeletePassword("");
        }}
      >
        {deleteTarget ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {t("legal.deleteConfirmBody", {
                tenant: tenantLabel(deleteTarget.tenantId),
                amount: formatRd(deleteTarget.amount),
              })}
            </p>
            {error ? (
              <p
                className="mb-3 text-sm font-semibold text-red-700"
                role="alert"
              >
                {error}
              </p>
            ) : null}
            <form
              className="grid gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                void confirmDelete().catch((err: Error) => {
                  setError(err.message);
                  toast.error(err.message);
                  setDeleteBusy(false);
                });
              }}
            >
              <Field label={t("login.password")} htmlFor="legal-del-pass">
                <input
                  id="legal-del-pass"
                  type="password"
                  className={inputClassName()}
                  value={deletePassword}
                  onChange={(e) => setDeletePassword(e.target.value)}
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2">
                <BtnPrimary type="submit" disabled={deleteBusy}>
                  {deleteBusy ? t("common.loading") : t("legal.confirmDelete")}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={deleteBusy}
                  onClick={() => {
                    setDeleteTarget(null);
                    setDeletePassword("");
                  }}
                >
                  {t("common.cancel")}
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
