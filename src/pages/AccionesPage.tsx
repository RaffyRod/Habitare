import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  filterSelectClassName,
  inputClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import {
  AUDIT_ACTION_FILTERS,
  AUDIT_ENTITY_FILTERS,
  auditActionGroup,
  auditActionGroupLabel,
  type AuditActionGroup,
} from "../lib/auditLabels";
import { userHas } from "../lib/auth";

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

const PAGE_SIZE = 15;

const ACTION_PILL: Record<AuditActionGroup, string> = {
  create:
    "bg-emerald-200 text-emerald-950 ring-1 ring-emerald-600/30 dark:bg-emerald-500/25 dark:text-emerald-100 dark:ring-emerald-300/45",
  update:
    "bg-sky-200 text-sky-950 ring-1 ring-sky-600/30 dark:bg-sky-500/25 dark:text-sky-100 dark:ring-sky-300/45",
  delete:
    "bg-red-200 text-red-950 ring-1 ring-red-600/35 dark:bg-red-500/30 dark:text-red-100 dark:ring-red-300/50",
  login:
    "bg-amber-200 text-amber-950 ring-1 ring-amber-600/30 dark:bg-amber-500/25 dark:text-amber-50 dark:ring-amber-300/45",
};

/**
 * Admin audit trail: who created, edited, or deleted data.
 */
export function AccionesPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const canView = userHas(user, "audit.view");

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
          auditActionGroupLabel(auditActionGroup(e.action))
            .toLowerCase()
            .includes(q)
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
        const aa = auditActionGroupLabel(auditActionGroup(a.action));
        const ab = auditActionGroupLabel(auditActionGroup(b.action));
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
  }, [items, query, action, sortKey, sortDir]);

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
        title="Historial de acciones"
        description="Quién creó, editó o borró datos en Habitare"
      />

      <p className="mb-3">
        <span className="rounded-full bg-[color-mix(in_srgb,var(--gold-500)_22%,white)] px-3 py-1 text-[0.72rem] font-extrabold text-[var(--green-900)] dark:bg-[color-mix(in_srgb,var(--gold-500)_28%,transparent)] dark:text-[var(--gold-100)]">
          Solo administrador
        </span>
      </p>

      {error ? (
        <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
          {error}
        </p>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-3">
        {[
          ["Hoy", String(todayCount)],
          ["Esta semana", String(weekCount)],
          ["Eliminaciones", String(deleteCount)],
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

      <Panel>
        <PanelBody>
          <div className="mb-4 flex flex-wrap items-end gap-3">
            <div className="min-w-[220px] flex-1">
              <Field label="Buscar" htmlFor="audit-q">
                <input
                  id="audit-q"
                  type="search"
                  className={inputClassName()}
                  placeholder="Usuario, detalle…"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                />
              </Field>
            </div>
            <Field label="Acción" htmlFor="audit-action">
              <select
                id="audit-action"
                className={filterSelectClassName()}
                value={action}
                onChange={(e) => setAction(e.target.value)}
              >
                <option value="">Todas</option>
                {AUDIT_ACTION_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Entidad" htmlFor="audit-entity">
              <select
                id="audit-entity"
                className={filterSelectClassName()}
                value={entityType}
                onChange={(e) => setEntityType(e.target.value)}
              >
                <option value="">Todas</option>
                {AUDIT_ENTITY_FILTERS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </Field>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="text-left text-xs tracking-wide text-[var(--muted)] uppercase">
                <tr>
                  {(
                    [
                      ["date", "Fecha"],
                      ["user", "Usuario"],
                      ["action", "Acción"],
                    ] as const
                  ).map(([key, label]) => {
                    const active = sortKey === key;
                    return (
                      <th key={key} className="px-2 py-2">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-[var(--green-800)] dark:hover:text-[var(--gold-100)]"
                          aria-label={`${label}. Ordenar`}
                          aria-pressed={active}
                          onClick={() => toggleSort(key)}
                        >
                          {label}
                          <span
                            aria-hidden
                            className={`text-[0.85rem] normal-case ${active ? "" : "opacity-35"}`}
                          >
                            {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                          </span>
                        </button>
                      </th>
                    );
                  })}
                  <th className="px-2 py-2">Detalle</th>
                </tr>
              </thead>
              <tbody>
                {pageRows.map((e) => {
                  const group = auditActionGroup(e.action);
                  return (
                    <tr key={e.id} className="border-t border-[var(--line)]">
                      <td className="px-2 py-2.5 whitespace-nowrap tabular-nums text-[var(--muted)]">
                        {new Date(e.createdAt).toLocaleString("es-DO")}
                      </td>
                      <td className="px-2 py-2.5 font-bold">
                        {e.actorUsername ?? "—"}
                      </td>
                      <td className="px-2 py-2.5 whitespace-nowrap">
                        <span
                          className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-extrabold tracking-wide whitespace-nowrap ${ACTION_PILL[group]}`}
                        >
                          {auditActionGroupLabel(group)}
                        </span>
                      </td>
                      <td className="px-2 py-2.5">{e.summary}</td>
                    </tr>
                  );
                })}
                {pageRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={4}
                      className="px-2 py-8 text-center text-[var(--muted)]"
                    >
                      No hay acciones con este filtro
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--line)] pt-3">
            <p className="m-0 text-sm text-[var(--muted)]">
              {filtered.length === 0
                ? "0 resultados"
                : `${from}–${to} de ${filtered.length}`}
            </p>
            <div className="flex items-center gap-2">
              <BtnGhost
                type="button"
                className="text-xs"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                Anterior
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
                Siguiente
              </BtnGhost>
            </div>
          </div>
        </PanelBody>
      </Panel>
    </div>
  );
}
