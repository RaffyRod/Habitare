import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  Field,
  filterSelectClassName,
  inputClassName,
  Modal,
  MoneyInput,
  PageHeader,
  Panel,
  PanelBody,
  selectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { formatRd } from "../lib/money";
import { monthNameEs } from "../lib/receiptPath";
import { matchesReceiptSearch } from "../lib/receiptNumber";
import {
  NOTIFICATION_KIND_LABEL,
  type NotificationKind,
} from "../lib/notificationTypes";
import type { TenantDto } from "../types/tenant";

type DocMode = "recibos" | "notificaciones" | "todos";

type ReceiptDto = {
  id: string;
  number: string;
  tenantId: string;
  type: "alquiler" | "mantenimiento" | "servicios" | "otro";
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: "pagado" | "parcial" | "pendiente";
  isHistoric: boolean;
  createdAt: string;
};

type NotificationDto = {
  id: string;
  number: string;
  tenantId: string;
  kind: NotificationKind;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  status: "emitida" | "anulada";
  createdAt: string;
};

type ReceiptRow = ReceiptDto & {
  doc: "recibo";
  tenantName: string;
  apartment: string;
};

type NotificationRow = NotificationDto & {
  doc: "notif";
  tenantName: string;
  apartment: string;
};

type HistoryRow = ReceiptRow | NotificationRow;

type EditReceiptForm = {
  type: ReceiptDto["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: string;
  status: ReceiptDto["status"];
  adminPassword: string;
};

type EditNotifForm = {
  kind: NotificationKind;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  currentRentAmount: string;
  newRentAmount: string;
  percent: string;
  effectiveDate: string;
  contractDate: string;
  letterCity: string;
  status: NotificationDto["status"];
  adminPassword: string;
};

const TYPE_LABEL: Record<ReceiptDto["type"], string> = {
  alquiler: "Alquiler",
  mantenimiento: "Mantenimiento",
  servicios: "Servicios",
  otro: "Otro",
};

const STATUS_LABEL: Record<ReceiptDto["status"], string> = {
  pagado: "Pagado",
  parcial: "Parcial",
  pendiente: "Pendiente",
};

function emptyEditReceipt(row: ReceiptRow): EditReceiptForm {
  return {
    type: row.type,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    amount: String(row.amount),
    status: row.status,
    adminPassword: "",
  };
}

function emptyEditNotif(row: NotificationRow): EditNotifForm {
  return {
    kind: row.kind,
    issueDate: row.issueDate,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    currentRentAmount:
      row.currentRentAmount !== null ? String(row.currentRentAmount) : "",
    newRentAmount: row.newRentAmount !== null ? String(row.newRentAmount) : "",
    percent: row.percent !== null ? String(row.percent) : "",
    effectiveDate: row.effectiveDate,
    contractDate: row.contractDate ?? "",
    letterCity: row.letterCity ?? "",
    status: row.status,
    adminPassword: "",
  };
}

function notifDetail(row: NotificationRow): string {
  if (row.kind === "aumento") {
    const pct = row.percent !== null ? `+${row.percent}%` : "Aumento";
    const nxt =
      row.newRentAmount !== null
        ? ` · nuevo ${formatRd(row.newRentAmount)}`
        : "";
    return `${pct}${nxt}`;
  }
  return "Petición formal";
}

/**
 * Historial unificado: recibos y notificaciones (segmented A).
 */
export function HistorialPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const now = new Date();
  const isAdmin = user?.role === "admin";

  const [docMode, setDocMode] = useState<DocMode>("recibos");
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "">(now.getMonth() + 1);
  const [type, setType] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [notifications, setNotifications] = useState<NotificationDto[]>([]);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [loading, setLoading] = useState(true);

  const [editingReceipt, setEditingReceipt] = useState<ReceiptRow | null>(null);
  const [editReceiptForm, setEditReceiptForm] =
    useState<EditReceiptForm | null>(null);
  const [editingNotif, setEditingNotif] = useState<NotificationRow | null>(
    null,
  );
  const [editNotifForm, setEditNotifForm] = useState<EditNotifForm | null>(
    null,
  );
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    if (month !== "") params.set("periodMonth", String(month));

    const receiptParams = new URLSearchParams(params);
    if (
      type === "alquiler" ||
      type === "mantenimiento" ||
      type === "servicios" ||
      type === "otro"
    ) {
      receiptParams.set("type", type);
    }

    const notifParams = new URLSearchParams(params);
    if (type === "aumento" || type === "desalojo") {
      notifParams.set("kind", type);
    }
    if (status === "emitida" || status === "anulada") {
      notifParams.set("status", status);
    }

    const needReceipts = docMode === "recibos" || docMode === "todos";
    const needNotifs = docMode === "notificaciones" || docMode === "todos";

    const [receiptData, notifData, tenantData] = await Promise.all([
      needReceipts
        ? apiRequest<{ items: ReceiptDto[] }>(
            `/api/receipts?${receiptParams.toString()}`,
            { token },
          )
        : Promise.resolve({ items: [] as ReceiptDto[] }),
      needNotifs
        ? apiRequest<{ items: NotificationDto[] }>(
            `/api/notifications?${notifParams.toString()}`,
            { token },
          )
        : Promise.resolve({ items: [] as NotificationDto[] }),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
    ]);

    setReceipts(receiptData.items);
    setNotifications(notifData.items);
    setTenants(tenantData.items);
    setLoading(false);
  }, [token, year, month, type, status, docMode]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setLoading(false);
      toast.error(err.message);
    });
  }, [load, toast]);

  const tenantById = useMemo(() => {
    const map = new Map<string, TenantDto>();
    for (const t of tenants) map.set(t.id, t);
    return map;
  }, [tenants]);

  const rows = useMemo(() => {
    const mapped: HistoryRow[] = [];

    if (docMode === "recibos" || docMode === "todos") {
      for (const r of receipts) {
        const tenant = tenantById.get(r.tenantId);
        const row: ReceiptRow = {
          ...r,
          doc: "recibo",
          tenantName: tenant?.fullName ?? "Inquilino",
          apartment: tenant?.apartment ?? "—",
        };
        if (status && status !== row.status) continue;
        if (
          !matchesReceiptSearch(query, {
            number: row.number,
            tenantName: row.tenantName,
            apartment: row.apartment,
          })
        ) {
          continue;
        }
        mapped.push(row);
      }
    }

    if (docMode === "notificaciones" || docMode === "todos") {
      for (const n of notifications) {
        const tenant = tenantById.get(n.tenantId);
        const row: NotificationRow = {
          ...n,
          doc: "notif",
          tenantName: tenant?.fullName ?? "Inquilino",
          apartment: tenant?.apartment ?? "—",
        };
        if (
          status &&
          (status === "pagado" ||
            status === "parcial" ||
            status === "pendiente") &&
          docMode === "todos"
        ) {
          // receipt-only status while viewing todos → skip notifs
          continue;
        }
        if (
          !matchesReceiptSearch(query, {
            number: row.number,
            tenantName: row.tenantName,
            apartment: row.apartment,
          })
        ) {
          continue;
        }
        mapped.push(row);
      }
    }

    return mapped;
  }, [receipts, notifications, tenantById, query, status, docMode]);

  const grouped = useMemo(() => {
    const map = new Map<string, HistoryRow[]>();
    for (const row of rows) {
      const key = `${row.periodYear}-${row.periodMonth}`;
      const list = map.get(key) ?? [];
      list.push(row);
      map.set(key, list);
    }
    return [...map.entries()]
      .sort((a, b) => b[0].localeCompare(a[0]))
      .map(([key, items]) => {
        const [y, m] = key.split("-").map(Number);
        return {
          key,
          label: `${monthNameEs((m ?? 1) - 1)} ${y}`,
          items: items.sort((a, b) =>
            a.apartment.localeCompare(b.apartment, "es"),
          ),
        };
      });
  }, [rows]);

  const receiptCount = rows.filter((r) => r.doc === "recibo").length;
  const notifCount = rows.filter((r) => r.doc === "notif").length;

  function clearFilters() {
    setQuery("");
    setYear(now.getFullYear());
    setMonth(now.getMonth() + 1);
    setType("");
    setStatus("");
  }

  function openEditReceipt(row: ReceiptRow) {
    setEditingReceipt(row);
    setEditReceiptForm(emptyEditReceipt(row));
    setEditError(null);
  }

  function openEditNotif(row: NotificationRow) {
    setEditingNotif(row);
    setEditNotifForm(emptyEditNotif(row));
    setEditError(null);
  }

  function closeEdit(force = false) {
    if (editBusy && !force) return;
    setEditingReceipt(null);
    setEditReceiptForm(null);
    setEditingNotif(null);
    setEditNotifForm(null);
    setEditError(null);
  }

  function saveEditReceipt(e: React.FormEvent) {
    e.preventDefault();
    if (!editingReceipt || !editReceiptForm || !token) return;
    const amount = Number(editReceiptForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setEditError("Monto inválido");
      return;
    }
    setEditBusy(true);
    setEditError(null);
    void apiRequest<{ id: string; number: string }>(
      `/api/receipts/${editingReceipt.id}`,
      {
        method: "PATCH",
        token,
        body: {
          type: editReceiptForm.type,
          issueDate: editReceiptForm.issueDate,
          periodYear: editReceiptForm.periodYear,
          periodMonth: editReceiptForm.periodMonth,
          amount,
          status: editReceiptForm.status,
          adminPassword: editReceiptForm.adminPassword,
        },
      },
    )
      .then(async (saved) => {
        toast.success(`Recibo ${saved.number} actualizado`);
        setEditBusy(false);
        closeEdit(true);
        await load();
      })
      .catch((err: Error) => {
        setEditError(err.message);
        toast.error(err.message);
        setEditBusy(false);
      });
  }

  function saveEditNotif(e: React.FormEvent) {
    e.preventDefault();
    if (!editingNotif || !editNotifForm || !token) return;
    setEditBusy(true);
    setEditError(null);
    const cur = editNotifForm.currentRentAmount
      ? Number(editNotifForm.currentRentAmount)
      : null;
    const nxt = editNotifForm.newRentAmount
      ? Number(editNotifForm.newRentAmount)
      : null;
    const pct = editNotifForm.percent ? Number(editNotifForm.percent) : null;
    void apiRequest<{ id: string; number: string }>(
      `/api/notifications/${editingNotif.id}`,
      {
        method: "PATCH",
        token,
        body: {
          kind: editNotifForm.kind,
          issueDate: editNotifForm.issueDate,
          periodYear: editNotifForm.periodYear,
          periodMonth: editNotifForm.periodMonth,
          currentRentAmount: cur,
          newRentAmount: nxt,
          percent: pct,
          effectiveDate: editNotifForm.effectiveDate,
          contractDate: editNotifForm.contractDate || null,
          letterCity: editNotifForm.letterCity || null,
          status: editNotifForm.status,
          adminPassword: editNotifForm.adminPassword,
        },
      },
    )
      .then(async (saved) => {
        toast.success(`Notificación ${saved.number} actualizada`);
        setEditBusy(false);
        closeEdit(true);
        await load();
      })
      .catch((err: Error) => {
        setEditError(err.message);
        toast.error(err.message);
        setEditBusy(false);
      });
  }

  const cta =
    docMode === "notificaciones" ? (
      <Link to="/notificaciones">
        <BtnPrimary type="button">Nueva notificación</BtnPrimary>
      </Link>
    ) : (
      <Link to="/recibo">
        <BtnPrimary type="button">Nuevo recibo</BtnPrimary>
      </Link>
    );

  const countLabel =
    docMode === "recibos"
      ? `${receiptCount} recibos visibles`
      : docMode === "notificaciones"
        ? `${notifCount} notificaciones visibles`
        : `${receiptCount} recibos · ${notifCount} notificaciones`;

  return (
    <div>
      <PageHeader
        title="Historial"
        description="Documentos emitidos del residencial"
        actions={cta}
      />

      <section
        className="mb-3 rounded-[18px] border border-[var(--line)] bg-[var(--surface)] p-4 shadow-[var(--shadow)]"
        aria-label="Tipo de documento"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-[180px]">
            <p className="m-0 text-[0.72rem] font-extrabold uppercase tracking-wider text-[var(--gold-600)]">
              Vista principal
            </p>
            <h2 className="font-brand m-0 text-[1.35rem] font-semibold leading-tight">
              ¿Qué quieres revisar?
            </h2>
            <p className="mt-1 text-sm text-[var(--muted)]">
              Cambia entre recibos y notificaciones sin mezclar el resto de
              filtros.
            </p>
          </div>
          <div
            className="inline-flex h-[52px] items-stretch gap-1 rounded-2xl border border-[var(--line)] p-1"
            style={{
              background: "color-mix(in srgb, var(--muted) 10%, transparent)",
            }}
            role="tablist"
            aria-label="Tipo de documento"
          >
            {(
              [
                ["recibos", "Recibos"],
                ["notificaciones", "Notificaciones"],
                ["todos", "Todos"],
              ] as const
            ).map(([mode, label]) => {
              const on = docMode === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`inline-flex items-center rounded-xl px-4 text-[0.95rem] font-extrabold whitespace-nowrap ${
                    on
                      ? "bg-white text-[var(--green-800)] shadow-[0_8px_18px_rgba(6,38,28,0.14)] dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => {
                    setDocMode(mode);
                    setType("");
                    setStatus("");
                  }}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      <Panel>
        <PanelBody>
          <div className="mb-4 flex flex-nowrap items-end gap-3 overflow-x-auto">
            <div className="shrink-0 self-center border-r border-[var(--line)] pr-3 text-[0.72rem] font-extrabold tracking-wide text-[var(--muted)] uppercase">
              Filtros
            </div>
            <input
              type="search"
              className={`${inputClassName()} min-w-[220px] flex-1`}
              placeholder="Inquilino, nº, apt…"
              aria-label="Buscar"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className={filterSelectClassName()}
              aria-label="Año"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[
                now.getFullYear(),
                now.getFullYear() - 1,
                now.getFullYear() - 2,
              ].map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
            <select
              className={filterSelectClassName()}
              aria-label="Mes"
              value={month === "" ? "" : String(month)}
              onChange={(e) =>
                setMonth(e.target.value === "" ? "" : Number(e.target.value))
              }
            >
              <option value="">Todos los meses</option>
              {Array.from({ length: 12 }, (_, i) => (
                <option key={i + 1} value={i + 1}>
                  {monthNameEs(i)}
                </option>
              ))}
            </select>
            <select
              className={filterSelectClassName()}
              aria-label="Tipo"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">Todos los tipos</option>
              {docMode !== "notificaciones" ? (
                <>
                  <option value="alquiler">Alquiler</option>
                  <option value="mantenimiento">Mantenimiento</option>
                  <option value="servicios">Servicios</option>
                  <option value="otro">Otro</option>
                </>
              ) : null}
              {docMode !== "recibos" ? (
                <>
                  <option value="aumento">Aumento</option>
                  <option value="desalojo">Desalojo</option>
                </>
              ) : null}
            </select>
            <select
              className={filterSelectClassName()}
              aria-label="Estado"
              value={status}
              onChange={(e) => setStatus(e.target.value)}
            >
              <option value="">Estado: todos</option>
              {docMode !== "notificaciones" ? (
                <>
                  <option value="pagado">Pagado</option>
                  <option value="parcial">Parcial</option>
                  <option value="pendiente">Pendiente</option>
                </>
              ) : null}
              {docMode !== "recibos" ? (
                <>
                  <option value="emitida">Emitida</option>
                  <option value="anulada">Anulada</option>
                </>
              ) : null}
            </select>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            <span className="rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
              {month === ""
                ? `Año ${year}`
                : `${monthNameEs(month - 1)} ${year}`}
            </span>
            <BtnGhost
              type="button"
              className="!px-3 !py-1.5 text-xs"
              onClick={clearFilters}
            >
              Limpiar
            </BtnGhost>
            <span className="font-semibold text-[var(--muted)]">
              {loading ? "Cargando…" : countLabel}
            </span>
          </div>

          {grouped.map((group) => (
            <details
              key={group.key}
              open
              className="mb-3 rounded-xl border border-[var(--line)]"
            >
              <summary className="font-brand flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 text-lg font-semibold">
                <span>{group.label}</span>
                <span className="text-sm font-semibold text-[var(--muted)]">
                  {group.items.length}
                </span>
              </summary>
              <div className="overflow-x-auto border-t border-[var(--line)] px-2 pb-2">
                <table className="w-max min-w-full text-sm">
                  <thead className="text-left text-xs tracking-wide text-[var(--muted)] uppercase">
                    <tr>
                      <th className="px-3 py-2 whitespace-nowrap">Nº</th>
                      {docMode === "todos" ? (
                        <th className="px-3 py-2 whitespace-nowrap">Doc</th>
                      ) : null}
                      <th className="px-3 py-2 whitespace-nowrap">Apt</th>
                      <th className="px-3 py-2 whitespace-nowrap">Inquilino</th>
                      <th className="px-3 py-2 whitespace-nowrap">Tipo</th>
                      <th className="px-3 py-2 whitespace-nowrap">
                        {docMode === "notificaciones"
                          ? "Detalle / Monto"
                          : docMode === "todos"
                            ? "Detalle / Monto"
                            : "Monto"}
                      </th>
                      <th className="px-3 py-2 whitespace-nowrap text-center">
                        Estado
                      </th>
                      <th className="px-3 py-2 whitespace-nowrap">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((row) => (
                      <tr
                        key={`${row.doc}-${row.id}`}
                        className="border-t border-[var(--line)]"
                      >
                        <td className="px-3 py-2 font-semibold whitespace-nowrap tabular-nums">
                          {row.number}
                        </td>
                        {docMode === "todos" ? (
                          <td className="px-3 py-2 whitespace-nowrap">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[0.72rem] font-bold ${
                                row.doc === "recibo"
                                  ? "bg-sky-100 text-sky-900 dark:bg-sky-900/40 dark:text-sky-100"
                                  : "bg-amber-100 text-amber-900 dark:bg-amber-900/40 dark:text-amber-100"
                              }`}
                            >
                              {row.doc === "recibo" ? "Recibo" : "Notif."}
                            </span>
                          </td>
                        ) : null}
                        <td className="px-3 py-2 whitespace-nowrap">
                          <AptBadge>{row.apartment}</AptBadge>
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {row.tenantName}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          {row.doc === "recibo"
                            ? TYPE_LABEL[row.type]
                            : NOTIFICATION_KIND_LABEL[row.kind]}
                        </td>
                        <td className="px-3 py-2 font-semibold whitespace-nowrap tabular-nums">
                          {row.doc === "recibo"
                            ? formatRd(row.amount)
                            : notifDetail(row)}
                        </td>
                        <td className="px-3 py-2 text-center whitespace-nowrap">
                          {row.doc === "recibo" ? (
                            <StatusPill
                              tone={
                                row.status === "pagado"
                                  ? "ok"
                                  : row.status === "parcial"
                                    ? "warn"
                                    : "info"
                              }
                            >
                              {STATUS_LABEL[row.status]}
                            </StatusPill>
                          ) : (
                            <StatusPill
                              tone={row.status === "emitida" ? "ok" : "warn"}
                            >
                              {row.status === "emitida" ? "Emitida" : "Anulada"}
                            </StatusPill>
                          )}
                        </td>
                        <td className="px-3 py-2 whitespace-nowrap">
                          <div className="inline-flex flex-nowrap gap-1.5">
                            {isAdmin ? (
                              <button
                                type="button"
                                className="rounded-lg border border-[var(--line)] bg-[var(--green-100)] px-2.5 py-1 text-xs font-bold text-[var(--green-800)] dark:text-[var(--cream-100)]"
                                onClick={() =>
                                  row.doc === "recibo"
                                    ? openEditReceipt(row)
                                    : openEditNotif(row)
                                }
                              >
                                Editar
                              </button>
                            ) : null}
                            {row.doc === "recibo" ? (
                              <>
                                <Link
                                  to={`/recibo?receiptId=${row.id}`}
                                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                >
                                  Ver
                                </Link>
                                <Link
                                  to={`/recibo?receiptId=${row.id}&print=1`}
                                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                >
                                  PDF
                                </Link>
                              </>
                            ) : (
                              <>
                                <Link
                                  to={`/notificaciones?notificationId=${row.id}`}
                                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                >
                                  Ver
                                </Link>
                                <Link
                                  to={`/notificaciones?notificationId=${row.id}&print=1`}
                                  className="rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                >
                                  PDF
                                </Link>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </details>
          ))}

          {!loading && grouped.length === 0 ? (
            <p className="px-2 py-8 text-center text-[var(--muted)]">
              No hay documentos guardados para este filtro
            </p>
          ) : null}
        </PanelBody>
      </Panel>

      <Modal
        open={Boolean(editingReceipt && editReceiptForm)}
        size="lg"
        title={
          editingReceipt
            ? `Editar recibo · ${editingReceipt.number}`
            : "Editar recibo"
        }
        onClose={closeEdit}
      >
        {editingReceipt && editReceiptForm ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {editingReceipt.tenantName} · Apt {editingReceipt.apartment}.
              Confirma con tu contraseña de administrador.
            </p>
            {editError ? (
              <p
                className="mb-3 text-sm font-semibold text-red-700"
                role="alert"
              >
                {editError}
              </p>
            ) : null}
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={saveEditReceipt}
            >
              <Field label="Tipo" htmlFor="edit-type">
                <select
                  id="edit-type"
                  className={selectClassName()}
                  value={editReceiptForm.type}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p
                        ? {
                            ...p,
                            type: e.target.value as ReceiptDto["type"],
                          }
                        : p,
                    )
                  }
                >
                  <option value="alquiler">Alquiler</option>
                  <option value="mantenimiento">Mantenimiento</option>
                  <option value="servicios">Servicios</option>
                  <option value="otro">Otro</option>
                </select>
              </Field>
              <Field label="Estado" htmlFor="edit-status">
                <select
                  id="edit-status"
                  className={selectClassName()}
                  value={editReceiptForm.status}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p
                        ? {
                            ...p,
                            status: e.target.value as ReceiptDto["status"],
                          }
                        : p,
                    )
                  }
                >
                  <option value="pagado">Pagado</option>
                  <option value="parcial">Parcial</option>
                  <option value="pendiente">Pendiente</option>
                </select>
              </Field>
              <Field label="Fecha emisión" htmlFor="edit-issue">
                <input
                  id="edit-issue"
                  type="date"
                  className={inputClassName()}
                  value={editReceiptForm.issueDate}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, issueDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Monto" htmlFor="edit-amount">
                <MoneyInput
                  id="edit-amount"
                  value={editReceiptForm.amount}
                  onChange={(v) =>
                    setEditReceiptForm((p) => (p ? { ...p, amount: v } : p))
                  }
                />
              </Field>
              <Field label="Año período" htmlFor="edit-year">
                <input
                  id="edit-year"
                  type="number"
                  className={inputClassName()}
                  value={editReceiptForm.periodYear}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, periodYear: Number(e.target.value) } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Mes período" htmlFor="edit-month">
                <select
                  id="edit-month"
                  className={selectClassName()}
                  value={editReceiptForm.periodMonth}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, periodMonth: Number(e.target.value) } : p,
                    )
                  }
                >
                  {Array.from({ length: 12 }, (_, i) => (
                    <option key={i + 1} value={i + 1}>
                      {monthNameEs(i)}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label="Contraseña admin" htmlFor="edit-pass">
                <input
                  id="edit-pass"
                  type="password"
                  className={inputClassName()}
                  value={editReceiptForm.adminPassword}
                  onChange={(e) =>
                    setEditReceiptForm((p) =>
                      p ? { ...p, adminPassword: e.target.value } : p,
                    )
                  }
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={editBusy}>
                  {editBusy ? "Guardando…" : "Guardar cambios"}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={editBusy}
                  onClick={() => closeEdit()}
                >
                  Cancelar
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>

      <Modal
        open={Boolean(editingNotif && editNotifForm)}
        size="lg"
        title={
          editingNotif
            ? `Editar notificación · ${editingNotif.number}`
            : "Editar notificación"
        }
        onClose={closeEdit}
      >
        {editingNotif && editNotifForm ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {editingNotif.tenantName} · Apt {editingNotif.apartment}. Confirma
              con tu contraseña de administrador.
            </p>
            {editError ? (
              <p
                className="mb-3 text-sm font-semibold text-red-700"
                role="alert"
              >
                {editError}
              </p>
            ) : null}
            <form
              className="grid gap-4 sm:grid-cols-2"
              onSubmit={saveEditNotif}
            >
              <Field label="Tipo" htmlFor="edit-n-kind">
                <select
                  id="edit-n-kind"
                  className={selectClassName()}
                  value={editNotifForm.kind}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p
                        ? {
                            ...p,
                            kind: e.target.value as NotificationKind,
                          }
                        : p,
                    )
                  }
                >
                  <option value="aumento">Aumento de alquiler</option>
                  <option value="desalojo">Petición de desalojo</option>
                </select>
              </Field>
              <Field label="Estado" htmlFor="edit-n-status">
                <select
                  id="edit-n-status"
                  className={selectClassName()}
                  value={editNotifForm.status}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p
                        ? {
                            ...p,
                            status: e.target.value as NotificationDto["status"],
                          }
                        : p,
                    )
                  }
                >
                  <option value="emitida">Emitida</option>
                  <option value="anulada">Anulada</option>
                </select>
              </Field>
              <Field label="Fecha emisión" htmlFor="edit-n-issue">
                <input
                  id="edit-n-issue"
                  type="date"
                  className={inputClassName()}
                  value={editNotifForm.issueDate}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, issueDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Fecha efectiva" htmlFor="edit-n-eff">
                <input
                  id="edit-n-eff"
                  type="date"
                  className={inputClassName()}
                  value={editNotifForm.effectiveDate}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, effectiveDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Alquiler actual" htmlFor="edit-n-cur">
                <MoneyInput
                  id="edit-n-cur"
                  value={editNotifForm.currentRentAmount}
                  onChange={(v) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, currentRentAmount: v } : p,
                    )
                  }
                />
              </Field>
              <Field label="Nuevo alquiler" htmlFor="edit-n-new">
                <MoneyInput
                  id="edit-n-new"
                  value={editNotifForm.newRentAmount}
                  onChange={(v) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, newRentAmount: v } : p,
                    )
                  }
                />
              </Field>
              <Field label="% aumento" htmlFor="edit-n-pct">
                <input
                  id="edit-n-pct"
                  type="number"
                  className={inputClassName()}
                  value={editNotifForm.percent}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, percent: e.target.value } : p,
                    )
                  }
                />
              </Field>
              <Field label="Contraseña admin" htmlFor="edit-n-pass">
                <input
                  id="edit-n-pass"
                  type="password"
                  className={inputClassName()}
                  value={editNotifForm.adminPassword}
                  onChange={(e) =>
                    setEditNotifForm((p) =>
                      p ? { ...p, adminPassword: e.target.value } : p,
                    )
                  }
                  required
                  autoComplete="current-password"
                />
              </Field>
              <div className="flex flex-wrap gap-2 sm:col-span-2">
                <BtnPrimary type="submit" disabled={editBusy}>
                  {editBusy ? "Guardando…" : "Guardar cambios"}
                </BtnPrimary>
                <BtnGhost
                  type="button"
                  disabled={editBusy}
                  onClick={() => closeEdit()}
                >
                  Cancelar
                </BtnGhost>
              </div>
            </form>
          </>
        ) : null}
      </Modal>
    </div>
  );
}
