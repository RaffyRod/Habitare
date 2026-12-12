import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  SearchField,
  filterSelectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import {
  AUDIT_ACTION_GROUPS,
  AUDIT_ENTITY_KEYS,
  auditActionGroup,
  auditActionMessageKey,
  auditEntityMessageKey,
  type AuditActionGroup,
} from "../lib/auditLabels";
import { userHas } from "../lib/auth";
import { TABLE_PAGE_SIZE } from "../lib/tablePagination";

type AuditEntry = {
  id: string;
  actorUsername: string | null;
  action: string;
  entityType: string;
  summary: string;
  createdAt: string;
};

type SortKey = "date" | "user" | "action";
type SortDir = "desc" | "asc";

const PAGE_SIZE = TABLE_PAGE_SIZE;

const ACTION_PILL: Record<AuditActionGroup, string> = {
  create: "bg-[#1f8a5b] text-white ring-1 ring-[#18724b]",
  update: "bg-[#2f9ecf] text-white ring-1 ring-[#2286b3]",
  delete: "bg-[#e11d48] text-white ring-1 ring-[#be123c]",
  login: "bg-[#f5c542] text-[#5c3d00] ring-1 ring-[#e0a820]",
};

/**
 * Admin audit trail: who created, edited, or deleted data.
 */
export function AccionesPage() {
  const { token, user } = useAuth();
  const { locale, t } = useLocale();
  const toast = useToast();
  const canView = userHas(user, "audit.view");
  const dateLocale = locale === "en" ? "en-US" : "es-DO";

  function actionLabel(group: AuditActionGroup): string {
    return t(`audit.action.${group}` as MessageKey);
  }

  const [items, setItems] = useState<AuditEntry[]>([]);
  const [query, setQuery] = useState("");
  const [action, setAction] = useState("");
  const [entityType, setEntityType] = useState("");
  const [sortKey, setSortKey] = useState<SortKey>("date");
  const [sortDir, setSortDir] = useState<SortDir>("desc");
  const [page, setPage] = useState(1);
  const [error, setError] = useState<string | null>(null);

  function toggleSort(key: SortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "desc" ? "asc" : "desc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "date" ? "desc" : "asc");
  }

  const load = useCallback(async () => {
    if (!token || !canView) return;
    const params = new URLSearchParams();
    params.set("limit", "500");
    if (entityType) params.set("entityType", entityType);
    const data = await apiRequest<{ items: AuditEntry[] }>(
      `/api/audit-logs?${params.toString()}`,
      { token },
    );
    setItems(data.items);
  }, [token, canView, entityType]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  useEffect(() => {
    setPage(1);
  }, [query, action, entityType, sortKey, sortDir]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = items.filter((e) => {
      if (action && auditActionGroup(e.action) !== action) return false;
      if (
        q &&
        !(
          (e.actorUsername ?? "").toLowerCase().includes(q) ||
          e.summary.toLowerCase().includes(q) ||
          e.entityType.toLowerCase().includes(q) ||
          e.action.toLowerCase().includes(q) ||
          t(auditActionMessageKey(e.action)).toLowerCase().includes(q) ||
          actionLabel(auditActionGroup(e.action)).toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
    const dir = sortDir === "desc" ? -1 : 1;
    rows.sort((a, b) => {
      if (sortKey === "user") {
        const ua = (a.actorUsername ?? "").toLowerCase();
        const ub = (b.actorUsername ?? "").toLowerCase();
        if (ua < ub) return -1 * dir;
        if (ua > ub) return 1 * dir;
      } else if (sortKey === "action") {
        const aa = actionLabel(auditActionGroup(a.action));
        const ab = actionLabel(auditActionGroup(b.action));
        if (aa < ab) return -1 * dir;
        if (aa > ab) return 1 * dir;
      } else {
        const ta = new Date(a.createdAt).getTime();
        const tb = new Date(b.createdAt).getTime();
        return (tb - ta) * (sortDir === "desc" ? 1 : -1);
      }
      return (
        (new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()) *
        (sortDir === "desc" ? 1 : -1)
      );
    });
    return rows;
  }, [items, query, action, sortKey, sortDir, locale, t]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const pageRows = filtered.slice(
    (safePage - 1) * PAGE_SIZE,
    safePage * PAGE_SIZE,
  );
  const from = filtered.length === 0 ? 0 : (safePage - 1) * PAGE_SIZE + 1;
  const to = Math.min(safePage * PAGE_SIZE, filtered.length);

  const now = new Date();
  const startOfToday = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
  ).getTime();
  const weekAgo = startOfToday - 6 * 24 * 60 * 60 * 1000;
  const todayCount = items.filter(
    (e) => new Date(e.createdAt).getTime() >= startOfToday,
  ).length;
  const weekCount = items.filter(
    (e) => new Date(e.createdAt).getTime() >= weekAgo,
  ).length;
  const deleteCount = items.filter(
    (e) => e.action === "delete" || e.action === "deactivate",
  ).length;

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  return (
    <div>
      <PageHeader
        title={t("audit.title")}
        description={t("audit.description")}
      />

      <p className="mb-3">
        <span className="rounded-full bg-[color-mix(in_srgb,var(--gold-500)_22%,white)] px-3 py-1 text-[0.72rem] font-extrabold text-[var(--green-900)] dark:bg-[color-mix(in_srgb,var(--gold-500)_28%,transparent)] dark:text-[var(--gold-100)]">
          {t("audit.adminOnly")}
        </span>
      </p>

      {error ? (
        <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[
          [t("audit.today"), String(todayCount)],
          [t("audit.thisWeek"), String(weekCount)],
          [t("audit.deletes"), String(deleteCount)],
        ].map(([label, value]) => (
          <div
            key={label}
            className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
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

      <Panel>
        <PanelBody>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <Field label={t("audit.search")} htmlFor="audit-q">
                <SearchField
                  id="audit-q"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder={t("audit.searchPlaceholder")}
                  aria-label={t("audit.search")}
                  className="w-full"
                />
              </Field>
            </div>
            <Field label={t("audit.colAction")} htmlFor="audit-action">
              <select
                id="audit-action"
                className={filterSelectClassName()}
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="">{t("common.all")}</option>
                {AUDIT_ACTION_GROUPS.map((value) => (
                  <option key={value} value={value}>
                    {actionLabel(value)}
                  </option>
                ))}
              </select>
            </Field>
            <Field label={t("audit.entity")} htmlFor="audit-entity">
              <select
                id="audit-entity"
                className={filterSelectClassName()}
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
              >
                <option value="">{t("common.all")}</option>
                {AUDIT_ENTITY_KEYS.map((value) => {
                  const key = auditEntityMessageKey(value);
                  return (
                    <option key={value} value={value}>
                      {key ? t(key) : value}
                    </option>
                  );
                })}
              </select>
            </Field>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-[#0f4a36] text-left text-xs tracking-wide text-[#f7efd9] uppercase dark:bg-[#0a3326]">
                <tr>
                  {(
                    [
                      ["date", t("audit.colDate")],
                      ["user", t("audit.colUser")],
                      ["action", t("audit.colAction")],
                    ] as const
                  ).map(([key, label]) => {
                    const active = sortKey === key;
                    return (
                      <th key={key} className="px-2.5 py-3">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-white"
                          aria-label={t("audit.sortLabel", { label })}
                          aria-pressed={active}
                          onClick={() => toggleSort(key)}
                        >
                          {label}
                          <span
                            aria-hidden
                            className={`text-[0.85rem] normal-case ${active ? "" : "opacity-40"}`}
                          >
                            {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  <th className="px-2.5 py-3">{t("audit.colDetail")}</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((e) => {
                  const group = auditActionGroup(e.action);
                  return (
                    <tr
                      key={e.id}
                      className="border-t border-[var(--line)] odd:bg-[#f3faf6] dark:odd:bg-[#15241e]"
                    >
                      <td className="px-2.5 py-2.5 whitespace-nowrap tabular-nums font-bold text-[var(--ink)]">
                        {new Date(e.createdAt).toLocaleString(dateLocale)}
                      </td>
                      <td className="px-2.5 py-2.5 font-bold">
                        {e.actorUsername ?? "—"}
                      </td>
                      <td className="px-2.5 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold tracking-wide whitespace-nowrap ${ACTION_PILL[group]}`}
                        >
                          {e.action === "void"
                            ? t(auditActionMessageKey(e.action))
                            : actionLabel(group)}
                        </span>
                      </td>
                      <td className="px-2.5 py-2.5 font-semibold">
                        {e.summary}
                      </td>
                    </tr>
                  );
                })}
                {pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-2 py-8 text-center text-[var(--muted)]"
                    >
                      {t("audit.empty")}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
            <p className="m-0 text-sm font-medium text-[var(--muted)]">
              {filtered.length === 0
                ? t("audit.resultsZero")
                : t("audit.resultsRange", {
                    from,
                    to,
                    total: filtered.length,
                  })}
            </p>
            <div className="flex items-center gap-2">
              <BtnGhost
                type="button"
                className="text-xs"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t("audit.prev")}
              </BtnGhost>
              <span className="text-sm font-bold tabular-nums">
                {safePage} / {totalPages}
              </span>
              <BtnGhost
                type="button"
                className="text-xs"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("audit.next")}
              </BtnGhost>
            </div>
          </div>
        </PanelBody>
      </Panel>
    </div>
  );
}
