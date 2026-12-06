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
import type { TenantDto } from "../types/tenant";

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

type ReceiptRow = ReceiptDto & {
  tenantName: string;
  apartment: string;
};

type EditForm = {
  type: ReceiptDto["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: string;
  status: ReceiptDto["status"];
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

function emptyEditForm(row: ReceiptRow): EditForm {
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

export function HistorialPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const now = new Date();
  const isAdmin = user?.role === "admin";
  const [query, setQuery] = useState("");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState<number | "">(now.getMonth() + 1);
  const [type, setType] = useState<ReceiptDto["type"] | "">("alquiler");
  const [status, setStatus] = useState<ReceiptDto["status"] | "">("");
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<ReceiptRow | null>(null);
  const [editForm, setEditForm] = useState<EditForm | null>(null);
  const [editBusy, setEditBusy] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    if (month !== "") params.set("periodMonth", String(month));
    if (type) params.set("type", type);
    const [receiptData, tenantData] = await Promise.all([
      apiRequest<{ items: ReceiptDto[] }>(
        `/api/receipts?${params.toString()}`,
        { token },
      ),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
    ]);
    setReceipts(receiptData.items);
    setTenants(tenantData.items);
    setLoading(false);
  }, [token, year, month, type]);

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
    const mapped: ReceiptRow[] = receipts.map((r) => {
      const tenant = tenantById.get(r.tenantId);
      return {
        ...r,
        tenantName: tenant?.fullName ?? "Inquilino",
        apartment: tenant?.apartment ?? "—",
      };
    });
    return mapped.filter((row) => {
      if (status && row.status !== status) return false;
      return matchesReceiptSearch(query, {
        number: row.number,
        tenantName: row.tenantName,
        apartment: row.apartment,
      });
    });
  }, [receipts, tenantById, query, status]);

  const grouped = useMemo(() => {
    const map = new Map<string, ReceiptRow[]>();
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

  function clearFilters() {
    setQuery("");
    setYear(now.getFullYear());
    setMonth(now.getMonth() + 1);
    setType("alquiler");
    setStatus("");
  }

  function openEdit(row: ReceiptRow) {
    setEditing(row);
    setEditForm(emptyEditForm(row));
    setEditError(null);
  }

  function closeEdit(force = false) {
    if (editBusy && !force) return;
    setEditing(null);
    setEditForm(null);
    setEditError(null);
  }

  function saveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editing || !editForm || !token) return;
    const amount = Number(editForm.amount);
    if (!Number.isFinite(amount) || amount < 0) {
      setEditError("Monto inválido");
      return;
    }
    setEditBusy(true);
    setEditError(null);
    void apiRequest<{ id: string; number: string; amount: number }>(
      `/api/receipts/${editing.id}`,
      {
        method: "PATCH",
        token,
        body: {
          type: editForm.type,
          issueDate: editForm.issueDate,
          periodYear: editForm.periodYear,
          periodMonth: editForm.periodMonth,
          amount,
          status: editForm.status,
          adminPassword: editForm.adminPassword,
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

  return (
    <div>
      <PageHeader
        title="Historial de recibos"
        description="Recibos reales de la base de datos · busca por inquilino, apto o nº"
        actions={
          <Link to="/recibo">
            <BtnPrimary type="button">Nuevo recibo</BtnPrimary>
          </Link>
        }
      />

      <Panel>
        <PanelBody>
          <div className="mb-4 flex flex-wrap gap-3">
            <input
              type="search"
              className={`${inputClassName()} min-w-[240px] flex-1`}
              placeholder="Buscar por inquilino + nº recibo (MR/A-1A/0012026), apt…"
              aria-label="Buscar recibos"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select
              className={filterSelectClassName()}
              aria-label="Año"
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
            >
              {[now.getFullYear(), now.getFullYear() - 1, now.getFullYear() - 2].map(
                (y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ),
              )}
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
              onChange={(e) =>
                setType(e.target.value as ReceiptDto["type"] | "")
              }
            >
              <option value="">Todos los tipos</option>
              <option value="alquiler">Alquiler</option>
              <option value="mantenimiento">Mantenimiento</option>
              <option value="servicios">Servicios</option>
              <option value="otro">Otro</option>
            </select>
            <select
              className={filterSelectClassName()}
              aria-label="Estado"
              value={status}
              onChange={(e) =>
                setStatus(e.target.value as ReceiptDto["status"] | "")
              }
            >
              <option value="">Estado: todos</option>
              <option value="pagado">Pagado</option>
              <option value="parcial">Parcial</option>
              <option value="pendiente">Pendiente</option>
            </select>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            {query ? (
              <span className="rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
                Buscar: {query}
              </span>
            ) : null}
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
              {loading ? "Cargando…" : `${rows.length} recibos visibles`}
            </span>
          </div>

          {grouped.map((group) => (
            <details
              key={group.key}
              open
              className="mb-3 rounded-xl border border-[var(--line)]"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-brand text-lg font-semibold">
                <span>{group.label}</span>
                <span className="text-sm font-semibold text-[var(--muted)]">
                  {group.items.length} recibos
                </span>
              </summary>
              <div className="overflow-x-auto border-t border-[var(--line)] px-2 pb-2">
                <table className="w-full min-w-[860px] text-sm">
                  <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                    <tr>
                      <th className="px-3 py-2">Nº</th>
                      <th className="px-3 py-2">Apt</th>
                      <th className="px-3 py-2">Inquilino</th>
                      <th className="px-3 py-2">Tipo</th>
                      <th className="px-3 py-2 text-right">Monto</th>
                      <th className="px-3 py-2 text-center">Estado</th>
                      <th className="px-3 py-2" />
                    </tr>
                  </thead>
                  <tbody>
                    {group.items.map((row) => (
                      <tr
                        key={row.id}
                        className="border-t border-[var(--line)]"
                      >
                        <td className="whitespace-nowrap px-3 py-2 font-semibold tabular-nums">
                          {row.number}
                        </td>
                        <td className="px-3 py-2">
                          <AptBadge>{row.apartment}</AptBadge>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2">
                          {row.tenantName}
                        </td>
                        <td className="px-3 py-2">{TYPE_LABEL[row.type]}</td>
                        <td className="px-3 py-2 text-right font-semibold tabular-nums">
                          {formatRd(row.amount)}
                        </td>
                        <td className="px-3 py-2 text-center">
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
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right">
                          {isAdmin ? (
                            <button
                              type="button"
                              className="mr-2 inline-block rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                              onClick={() => openEdit(row)}
                            >
                              Editar
                            </button>
                          ) : null}
                          <Link
                            to={`/recibo?receiptId=${row.id}`}
                            className="mr-2 inline-block rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                          >
                            Ver
                          </Link>
                          <Link
                            to={`/recibo?receiptId=${row.id}&print=1`}
                            className="inline-block rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                          >
                            PDF
                          </Link>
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
              No hay recibos guardados para este filtro
            </p>
          ) : null}
        </PanelBody>
      </Panel>

      <Modal
        open={Boolean(editing && editForm)}
        size="lg"
        title={
          editing
            ? `Editar recibo · ${editing.number}`
            : "Editar recibo"
        }
        onClose={closeEdit}
      >
        {editing && editForm ? (
          <>
            <p className="mb-3 text-sm text-[var(--muted)]">
              {editing.tenantName} · Apt {editing.apartment}. Confirma con tu
              contraseña de administrador para guardar.
            </p>
            {editError ? (
              <p className="mb-3 text-sm font-semibold text-red-700" role="alert">
                {editError}
              </p>
            ) : null}
            <form className="grid gap-4 sm:grid-cols-2" onSubmit={saveEdit}>
              <Field label="Tipo" htmlFor="edit-type">
                <select
                  id="edit-type"
                  className={selectClassName()}
                  value={editForm.type}
                  onChange={(e) =>
                    setEditForm((p) =>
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
                  value={editForm.status}
                  onChange={(e) =>
                    setEditForm((p) =>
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
                  value={editForm.issueDate}
                  onChange={(e) =>
                    setEditForm((p) =>
                      p ? { ...p, issueDate: e.target.value } : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Monto" htmlFor="edit-amount">
                <MoneyInput
                  id="edit-amount"
                  value={editForm.amount}
                  onChange={(v) =>
                    setEditForm((p) => (p ? { ...p, amount: v } : p))
                  }
                />
              </Field>
              <Field label="Año período" htmlFor="edit-year">
                <input
                  id="edit-year"
                  type="number"
                  className={inputClassName()}
                  value={editForm.periodYear}
                  onChange={(e) =>
                    setEditForm((p) =>
                      p
                        ? { ...p, periodYear: Number(e.target.value) }
                        : p,
                    )
                  }
                  required
                />
              </Field>
              <Field label="Mes período" htmlFor="edit-month">
                <select
                  id="edit-month"
                  className={selectClassName()}
                  value={editForm.periodMonth}
                  onChange={(e) =>
                    setEditForm((p) =>
                      p
                        ? { ...p, periodMonth: Number(e.target.value) }
                        : p,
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
                  value={editForm.adminPassword}
                  onChange={(e) =>
                    setEditForm((p) =>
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
                <BtnGhost type="button" disabled={editBusy} onClick={() => closeEdit()}>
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
