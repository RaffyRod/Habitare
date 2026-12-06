import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  inputClassName,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { formatRd } from "../lib/money";
import {
  buildTenantPaymentHistory,
  summarizePaymentHistory,
  toTimelineItem,
  type PaymentHistoryRow,
  type ReceiptLike,
} from "../lib/paymentHistory";
import { openSystemPrint } from "../lib/print";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
} from "../lib/periodRange";
import { monthNameEs } from "../lib/receiptPath";
import type { TenantDto } from "../types/tenant";

type StatusFilter = "Todos" | "A tiempo" | "Tarde" | "Pendiente" | "Parcial";
type ReceiptTypeFilter = "alquiler" | "all";

type ReceiptDto = ReceiptLike & {
  number?: string;
  createdAt?: string;
};

/**
 * Build payment rows for the selected report scope.
 */
function buildScopedRows(input: {
  scope: "Inquilino" | "Sección" | "Todo";
  tenants: TenantDto[];
  tenantId: string;
  section: string;
  receipts: ReceiptLike[];
  year: number;
  monthIndex: number | null;
  type: ReceiptTypeFilter;
}): PaymentHistoryRow[] {
  const scopedTenants =
    input.scope === "Inquilino"
      ? input.tenants.filter((t) => t.id === input.tenantId)
      : input.scope === "Sección"
        ? input.tenants.filter((t) => t.section === input.section && t.isActive)
        : input.tenants.filter((t) => t.isActive);

  const rows: PaymentHistoryRow[] = [];
  for (const tenant of scopedTenants) {
    const rentRows = buildTenantPaymentHistory({
      tenant,
      receipts: input.receipts,
      year: input.year,
      monthIndex: input.monthIndex,
      type: "alquiler",
    });

    for (const row of rentRows) {
      rows.push(
        input.scope === "Inquilino"
          ? row
          : {
              ...row,
              periodLabel: `${tenant.fullName.split(" ")[0]} · ${row.periodLabel}`,
            },
      );
    }

    if (input.type !== "all") continue;

    const extras = input.receipts.filter(
      (r) =>
        r.tenantId === tenant.id &&
        r.type !== "alquiler" &&
        r.periodYear === input.year &&
        (input.monthIndex == null || r.periodMonth === input.monthIndex + 1),
    );
    for (const receipt of extras) {
      const built = buildTenantPaymentHistory({
        tenant,
        receipts: [receipt],
        year: receipt.periodYear,
        monthIndex: receipt.periodMonth - 1,
        type: receipt.type,
      }).filter((r) => r.receiptId === receipt.id);
      for (const row of built) {
        rows.push({
          ...row,
          periodLabel:
            input.scope === "Inquilino"
              ? `${row.periodLabel} · ${receipt.type}`
              : `${tenant.fullName.split(" ")[0]} · ${row.periodLabel} · ${receipt.type}`,
        });
      }
    }
  }

  return rows.sort((a, b) => {
    const av = a.year * 12 + a.monthIndex;
    const bv = b.year * 12 + b.monthIndex;
    return bv - av;
  });
}

export function PagosPage() {
  const { token } = useAuth();
  const toast = useToast();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<"Inquilino" | "Sección" | "Todo">(
    "Inquilino",
  );
  const [tenantId, setTenantId] = useState("");
  const [section, setSection] = useState("A");
  const [year, setYear] = useState(new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(new Date().getMonth());
  const [periodMode, setPeriodMode] = useState<"year" | "month">("year");
  const [typeFilter, setTypeFilter] = useState<ReceiptTypeFilter>("alquiler");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Todos");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
        token,
      });
      if (cancelled) return;
      setTenants(data.items);
      if (data.items[0]) setTenantId((prev) => prev || data.items[0].id);
    }
    void load().catch(() => undefined);
    return () => {
      cancelled = true;
    };
  }, [token]);

  const selected = tenants.find((t) => t.id === tenantId) ?? null;
  const periods = useMemo(() => {
    if (scope !== "Inquilino" || !selected) {
      return availablePeriods(new Date(2025, 0, 1));
    }
    return availablePeriods(new Date(selected.createdAt));
  }, [scope, selected]);

  const years = availableYears(periods);
  const months = availableMonthsForYear(periods, year);

  useEffect(() => {
    if (!periods.length) return;
    const next = clampPeriod(periods, year, monthIndex);
    if (next.year !== year) setYear(next.year);
    if (next.monthIndex !== monthIndex) setMonthIndex(next.monthIndex);
  }, [periods, year, monthIndex]);

  const reportMonthIndex = periodMode === "month" ? monthIndex : null;

  async function loadReceipts() {
    if (!token) return;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    if (scope === "Inquilino" && tenantId) {
      params.set("tenantId", tenantId);
    }
    if (typeFilter === "alquiler") {
      params.set("type", "alquiler");
    }
    const data = await apiRequest<{ items: ReceiptDto[] }>(
      `/api/receipts?${params.toString()}`,
      { token },
    );
    setReceipts(data.items);
    setLoading(false);
  }

  useEffect(() => {
    if (!token) return;
    if (scope === "Inquilino" && !tenantId) return;
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    if (scope === "Inquilino" && tenantId) {
      params.set("tenantId", tenantId);
    }
    if (typeFilter === "alquiler") {
      params.set("type", "alquiler");
    }
    void apiRequest<{ items: ReceiptDto[] }>(
      `/api/receipts?${params.toString()}`,
      { token },
    )
      .then((data) => {
        if (cancelled) return;
        setReceipts(data.items);
      })
      .catch(() => {
        if (!cancelled) setReceipts([]);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [token, scope, tenantId, year, typeFilter]);

  const allRows = useMemo(
    () =>
      buildScopedRows({
        scope,
        tenants,
        tenantId,
        section,
        receipts,
        year,
        monthIndex: reportMonthIndex,
        type: typeFilter,
      }),
    [
      scope,
      tenants,
      tenantId,
      section,
      receipts,
      year,
      reportMonthIndex,
      typeFilter,
    ],
  );

  const rows = useMemo(() => {
    if (statusFilter === "Todos") return allRows;
    return allRows.filter((r) => r.status === statusFilter);
  }, [allRows, statusFilter]);

  const stats = useMemo(() => summarizePaymentHistory(allRows), [allRows]);
  const timeline = useMemo(
    () => rows.slice(0, 24).map(toTimelineItem),
    [rows],
  );

  const cardTitle =
    scope === "Todo"
      ? "Todo el residencial"
      : scope === "Sección"
        ? `Sección ${section}`
        : (selected?.fullName ?? "Inquilino");

  const cardMeta =
    scope === "Todo"
      ? "Reporte consolidado · todas las secciones"
      : scope === "Sección"
        ? "Todos los inquilinos de la sección seleccionada"
        : selected
          ? `Apt ${selected.apartment} · Sección ${selected.section} · Monto alquiler RD$ ${selected.rentAmount.toLocaleString("es-DO")} · Vence el día ${selected.paymentDay} del mes siguiente`
          : "—";

  const typeLabel = typeFilter === "alquiler" ? "Alquiler" : "Todos los tipos";
  const periodLabel =
    periodMode === "year" ? String(year) : `${monthNameEs(monthIndex)} ${year}`;

  const statCards = [
    {
      label: "Total pagado a la fecha",
      value: formatRd(stats.totalPaid),
      hint:
        stats.paidCount > 0
          ? `${stats.paidCount} pago${stats.paidCount === 1 ? "" : "s"} · ${typeLabel.toLowerCase()}`
          : "Sin pagos registrados",
    },
    {
      label: "Puntualidad",
      value:
        stats.punctualityPct !== null ? `${stats.punctualityPct}%` : "—",
      hint:
        stats.punctualityPct !== null
          ? `${stats.onTimeCount} a tiempo · ${stats.lateCount} tarde`
          : "Aún no hay pagos cerrados",
    },
    {
      label: "Promedio de atraso",
      value: stats.avgLateDays !== null ? `${stats.avgLateDays}d` : "—",
      hint: stats.avgLateDays !== null ? "En pagos tardíos" : "Sin atrasos",
    },
    {
      label: "Pendiente este mes",
      value:
        stats.pendingThisMonth > 0 ? formatRd(stats.pendingThisMonth) : "—",
      hint: stats.pendingDueLabel
        ? `Vence ${stats.pendingDueLabel}`
        : "Sin saldo pendiente este mes",
    },
  ];

  return (
    <div>
      <PageHeader
        title="Historial de pagos"
        description="Por inquilino, sección, mes o año · puntualidad y totales"
        actions={
          <>
            <BtnGhost
              type="button"
              onClick={() => {
                if (!rows.length) {
                  toast.info("No hay filas para exportar");
                  return;
                }
                const lines = [
                  "Periodo,Vence,Pagado,Monto,Balance,Estado,Atraso",
                  ...rows.map(
                    (r) =>
                      `${r.periodLabel},${r.due},${r.paid},${r.amount},${r.balance},${r.status},${r.delay}`,
                  ),
                ];
                const blob = new Blob([lines.join("\n")], {
                  type: "text/csv;charset=utf-8",
                });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `habitare-pagos-${year}.csv`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("CSV exportado (Habitare-pagos)");
              }}
            >
              Exportar CSV
            </BtnGhost>
            <BtnGhost
              type="button"
              onClick={() => {
                toast.info("Abriendo impresoras del sistema…");
                void openSystemPrint({ pageSize: "Letter" }).then((result) => {
                  if (result.ok) {
                    toast.success("Reporte enviado a impresión");
                  } else if (
                    result.reason &&
                    result.reason !== "Impresión cancelada"
                  ) {
                    toast.error(result.reason);
                  }
                });
              }}
            >
              Imprimir reporte
            </BtnGhost>
            <Link to="/recibo">
              <BtnPrimary type="button">Registrar / recibo</BtnPrimary>
            </Link>
          </>
        }
      />

      <Panel className="mb-4">
        <PanelHead
          title="Generar historial"
          meta={<StatusPill tone="info">Alcance del reporte</StatusPill>}
        />
        <PanelBody>
          <div className="flex flex-wrap items-end gap-3">
            <Field label="Ver por">
              <select
                className={inputClassName()}
                value={scope}
                onChange={(e) =>
                  setScope(e.target.value as "Inquilino" | "Sección" | "Todo")
                }
              >
                <option>Inquilino</option>
                <option>Sección</option>
                <option value="Todo">Todo el residencial</option>
              </select>
            </Field>
            {scope === "Inquilino" ? (
              <Field label="Inquilino">
                <select
                  className={inputClassName()}
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} · {t.apartment}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {scope === "Sección" ? (
              <Field label="Sección">
                <select
                  className={inputClassName()}
                  value={section}
                  onChange={(e) => setSection(e.target.value)}
                >
                  {["A", "B", "C", "D", "E"].map((s) => (
                    <option key={s}>{s}</option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Periodo">
              <select
                className={inputClassName()}
                value={periodMode}
                onChange={(e) =>
                  setPeriodMode(e.target.value as "year" | "month")
                }
              >
                <option value="year">Año completo</option>
                <option value="month">Mes</option>
              </select>
            </Field>
            <Field label="Año">
              <select
                className={inputClassName()}
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </Field>
            {periodMode === "month" ? (
              <Field label="Mes">
                <select
                  className={inputClassName()}
                  value={monthIndex}
                  onChange={(e) => setMonthIndex(Number(e.target.value))}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {monthNameEs(m)}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label="Tipo">
              <select
                className={inputClassName()}
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as ReceiptTypeFilter)
                }
              >
                <option value="alquiler">Alquiler</option>
                <option value="all">Todos los tipos</option>
              </select>
            </Field>
            <BtnPrimary
              type="button"
              disabled={loading}
              onClick={() => {
                void loadReceipts()
                  .then(() => {
                    toast.success(
                      `Historial generado · ${
                        scope === "Todo"
                          ? "todo el residencial"
                          : scope === "Sección"
                            ? `sección ${section}`
                            : (selected?.fullName ?? "inquilino")
                      } · ${periodLabel}`,
                    );
                  })
                  .catch(() => {
                    toast.error("No se pudo cargar el historial");
                  });
              }}
            >
              {loading ? "Cargando…" : "Generar"}
            </BtnPrimary>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">
            Solo recibos guardados en la base de datos
            {selected && scope === "Inquilino"
              ? ` · vence día ${selected.paymentDay} del mes siguiente`
              : ""}{" "}
            · {periodLabel}
          </p>
        </PanelBody>
      </Panel>

      <div
        className="mb-4 flex flex-wrap items-center gap-4 rounded-2xl border border-[var(--line)] p-4 shadow-soft"
        style={{ background: "var(--surface)" }}
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[var(--gold-500)] text-sm font-bold text-[var(--green-900)]">
          {scope === "Inquilino" && selected
            ? selected.fullName
                .split(" ")
                .slice(0, 2)
                .map((p) => p[0])
                .join("")
            : scope === "Sección"
              ? section
              : "MR"}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-brand text-xl font-semibold">{cardTitle}</h2>
          <p className="text-sm text-[var(--muted)]">{cardMeta}</p>
        </div>
        <Field label="Puntualidad">
          <select
            className={inputClassName()}
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value as StatusFilter)}
            style={{ minWidth: 140 }}
          >
            <option>Todos</option>
            <option>A tiempo</option>
            <option>Tarde</option>
            <option>Pendiente</option>
            <option>Parcial</option>
          </select>
        </Field>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((s) => (
          <article
            key={s.label}
            className="rounded-2xl border border-[var(--line)] p-4 shadow-soft"
            style={{ background: "var(--surface)" }}
          >
            <div className="text-sm text-[var(--muted)]">{s.label}</div>
            <div className="mt-1 font-brand text-3xl">{s.value}</div>
            <div className="mt-2 text-xs text-[var(--muted)]">{s.hint}</div>
          </article>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel>
          <PanelHead
            title="Detalle mes a mes"
            meta={
              <span className="text-xs text-[var(--muted)]">
                {periodLabel} · {typeLabel}
              </span>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-3">Período</th>
                  <th className="px-3 py-3">Debía pagar</th>
                  <th className="px-3 py-3">Pagó</th>
                  <th className="px-3 py-3 text-right">Monto</th>
                  <th className="px-3 py-3 text-right">Saldo</th>
                  <th className="px-3 py-3 text-center">Estado</th>
                  <th className="px-3 py-3 text-right">Atraso</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-3 py-8 text-center text-sm text-[var(--muted)]"
                    >
                      {loading
                        ? "Cargando historial…"
                        : "Sin períodos en este alcance. Registra recibos en Recibo para llenar el historial."}
                    </td>
                  </tr>
                ) : (
                  rows.map((row) => (
                    <tr
                      key={`${row.periodKey}-${row.periodLabel}-${row.receiptId ?? "x"}`}
                      className="border-t border-[var(--line)]"
                    >
                      <td className="px-3 py-3 font-semibold">
                        {row.periodLabel}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--muted)]">
                        {row.due}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--muted)]">
                        {row.paid}
                      </td>
                      <td className="px-3 py-3 text-right font-semibold tabular-nums">
                        {row.amount}
                      </td>
                      <td
                        className={`px-3 py-3 text-right font-semibold tabular-nums ${
                          row.balanceValue > 0 ? "text-amber-700" : ""
                        }`}
                      >
                        {row.balance}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <StatusPill
                          tone={
                            row.status === "A tiempo"
                              ? "ok"
                              : row.status === "Parcial"
                                ? "info"
                                : "warn"
                          }
                        >
                          {row.status}
                        </StatusPill>
                      </td>
                      <td
                        className={`px-3 py-3 text-right tabular-nums ${
                          row.late ? "text-amber-700" : ""
                        }`}
                      >
                        {row.delay}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          to={
                            tenantId
                              ? `/recibo?tenantId=${tenantId}`
                              : "/recibo"
                          }
                          className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                        >
                          {row.status === "Pendiente" || row.status === "Parcial"
                            ? "Cobrar"
                            : "Ver recibo"}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3">
            <div>
              <div className="text-xs text-[var(--muted)]">
                Sumatoria a la fecha ({cardTitle})
              </div>
              <div className="text-xs text-[var(--muted)]">
                {stats.paidCount > 0
                  ? `${stats.paidCount} pago${stats.paidCount === 1 ? "" : "s"} en ${periodLabel}`
                  : `Sin pagos en ${periodLabel}`}
              </div>
            </div>
            <strong>{formatRd(stats.totalPaid)}</strong>
          </div>
        </Panel>

        <Panel>
          <PanelHead
            title="Línea de tiempo"
            meta={
              <span className="text-xs text-[var(--muted)]">Lectura rápida</span>
            }
          />
          <PanelBody>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {loading
                  ? "Cargando…"
                  : "Todavía no hay eventos. Cuando registres un recibo, aparece aquí con su estado."}
              </p>
            ) : (
              <ul className="space-y-5">
                {timeline.map((item) => (
                  <li key={item.periodKey + item.title} className="flex gap-3">
                    <div className="flex w-4 flex-col items-center">
                      <span
                        className={`mt-1 h-3 w-3 rounded-full ${
                          item.node === "ok"
                            ? "bg-emerald-600"
                            : item.node === "pending"
                              ? "bg-amber-500"
                              : item.node === "partial"
                                ? "bg-sky-600"
                                : "bg-orange-500"
                        }`}
                      />
                      <span className="mt-1 w-px flex-1 bg-[var(--line)]" />
                    </div>
                    <div className="min-w-0 flex-1 pb-1">
                      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                        <h3 className="font-brand text-base font-semibold">
                          {item.title}
                        </h3>
                        <StatusPill tone={item.tone}>{item.status}</StatusPill>
                      </div>
                      <div className="grid gap-2 sm:grid-cols-3">
                        <div className="rounded-lg border border-[var(--line)] px-2.5 py-2 text-xs">
                          <span className="block text-[var(--muted)]">
                            Le tocaba
                          </span>
                          <strong>{item.due}</strong>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] px-2.5 py-2 text-xs">
                          <span className="block text-[var(--muted)]">Pagó</span>
                          <strong>{item.paid}</strong>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] px-2.5 py-2 text-xs">
                          <span className="block text-[var(--muted)]">Monto</span>
                          <strong>{item.amount}</strong>
                        </div>
                      </div>
                      {item.note ? (
                        <p className="mt-2 text-xs text-[var(--muted)]">
                          {item.note}
                        </p>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
