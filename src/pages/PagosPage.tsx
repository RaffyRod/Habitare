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
import { openSystemPrint } from "../lib/print";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
} from "../lib/periodRange";
import { monthNameEs } from "../lib/receiptPath";
import type { TenantDto } from "../types/tenant";

const rows = [
  {
    period: "Dic 2026",
    due: "05/12/2026",
    paid: "—",
    amount: "—",
    balance: "10,000",
    status: "Pendiente" as const,
    delay: "—",
    late: false,
  },
  {
    period: "Nov 2026",
    due: "05/11/2026",
    paid: "04/11/2026",
    amount: "10,000",
    balance: "0",
    status: "A tiempo" as const,
    delay: "0 d",
    late: false,
  },
  {
    period: "Oct 2026",
    due: "05/10/2026",
    paid: "09/10/2026",
    amount: "10,000",
    balance: "0",
    status: "Tarde" as const,
    delay: "+4 d",
    late: true,
  },
  {
    period: "Sep 2026",
    due: "05/09/2026",
    paid: "05/09/2026",
    amount: "10,000",
    balance: "0",
    status: "A tiempo" as const,
    delay: "0 d",
    late: false,
  },
  {
    period: "Ago 2026",
    due: "05/08/2026",
    paid: "12/08/2026",
    amount: "8,000",
    balance: "2,000",
    status: "Parcial" as const,
    delay: "+7 d",
    late: true,
  },
];

const timeline = [
  {
    title: "Diciembre 2026 · pendiente",
    status: "Pendiente",
    tone: "warn" as const,
    due: "05/12/2026",
    paid: "—",
    amount: "RD$ 10,000",
    note: null,
    node: "pending",
  },
  {
    title: "Noviembre 2026 · a tiempo",
    status: "A tiempo",
    tone: "ok" as const,
    due: "05/11/2026",
    paid: "04/11/2026",
    amount: "RD$ 10,000",
    note: "Pagó 1 día antes del vencimiento.",
    node: "ok",
  },
  {
    title: "Octubre 2026 · tarde",
    status: "Tarde · +4 días",
    tone: "warn" as const,
    due: "05/10/2026",
    paid: "09/10/2026",
    amount: "RD$ 10,000",
    note: "Le tocaba el día 5; pagó el día 9.",
    node: "late",
  },
  {
    title: "Agosto 2026 · parcial",
    status: "Parcial",
    tone: "info" as const,
    due: "05/08/2026",
    paid: "12/08/2026",
    amount: "8,000 / 10,000",
    note: "Abono parcial · faltan RD$ 2,000 · atraso 7 días.",
    node: "partial",
  },
];

export function PagosPage() {
  const { token } = useAuth();
  const toast = useToast();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [scope, setScope] = useState<"Inquilino" | "Sección" | "Todo">("Inquilino");
  const [tenantId, setTenantId] = useState("");
  const [section, setSection] = useState("A");
  const [year, setYear] = useState(new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(new Date().getMonth());
  const [periodMode, setPeriodMode] = useState<"year" | "month">("year");

  useEffect(() => {
    let cancelled = false;
    async function load() {
      const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
        token,
      });
      if (cancelled) return;
      setTenants(data.items);
      if (data.items[0]) setTenantId(data.items[0].id);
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
          ? `Apt ${selected.apartment} · Sección ${selected.section} · Alquiler RD$ ${selected.rentAmount.toLocaleString("es-DO")} · Día de pago: ${selected.paymentDay} de cada mes`
          : "—";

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
                const lines = [
                  "Periodo,Vence,Pagado,Monto,Balance,Estado,Atraso",
                  ...rows.map(
                    (r) =>
                      `${r.period},${r.due},${r.paid},${r.amount},${r.balance},${r.status},${r.delay}`,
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
              <select className={inputClassName()} defaultValue="Alquiler">
                <option>Alquiler</option>
                <option>Todos los tipos</option>
              </select>
            </Field>
            <BtnPrimary
              type="button"
              onClick={() => {
                toast.success(
                  `Historial generado · ${
                    scope === "Todo"
                      ? "todo el residencial"
                      : scope === "Sección"
                        ? `sección ${section}`
                        : selected?.fullName ?? "inquilino"
                  } · ${
                    periodMode === "year"
                      ? year
                      : `${monthNameEs(monthIndex)} ${year}`
                  }`,
                );
              }}
            >
              Generar
            </BtnPrimary>
          </div>
          {selected && scope === "Inquilino" ? (
            <p className="mt-3 text-xs text-[var(--muted)]">
              Año/mes solo desde el alta en BD (
              {new Date(selected.createdAt).toLocaleDateString("es-DO")}) ·{" "}
              {years.join(", ")}
              {periodMode === "month"
                ? ` · meses ${year}: ${months.map((m) => monthNameEs(m)).join(", ")}`
                : ""}
            </p>
          ) : null}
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
          <select className={inputClassName()} defaultValue="Todos" style={{ minWidth: 140 }}>
            <option>Todos</option>
            <option>A tiempo</option>
            <option>Tarde</option>
            <option>Pendiente</option>
            <option>Parcial</option>
          </select>
        </Field>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[
          {
            label: "Total pagado a la fecha",
            value: "RD$110k",
            hint: "11 meses · solo alquiler",
          },
          {
            label: "Puntualidad",
            value: "82%",
            hint: "9 a tiempo · 2 tarde",
          },
          {
            label: "Promedio de atraso",
            value: "3.5d",
            hint: "En pagos tardíos",
          },
          {
            label: "Pendiente este mes",
            value: "RD$10k",
            hint: "Vence 05/12/2026",
          },
        ].map((s) => (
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
              <span className="text-xs text-[var(--muted)]">{year} · Alquiler</span>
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
                {rows.map((row) => (
                  <tr key={row.period} className="border-t border-[var(--line)]">
                    <td className="px-3 py-3 font-semibold">{row.period}</td>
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
                        row.balance !== "0" ? "text-amber-700" : ""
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
                        {row.status === "Pendiente" ? "Cobrar" : "Ver recibo"}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3">
            <div>
              <div className="text-xs text-[var(--muted)]">
                Sumatoria a la fecha ({cardTitle})
              </div>
              <div className="text-xs text-[var(--muted)]">
                Pagos registrados de ene–nov {year}
              </div>
            </div>
            <strong>RD$ 110,000.00</strong>
          </div>
        </Panel>

        <Panel>
          <PanelHead
            title="Línea de tiempo"
            meta={<span className="text-xs text-[var(--muted)]">Lectura rápida</span>}
          />
          <PanelBody>
            <ul className="space-y-5">
              {timeline.map((item) => (
                <li key={item.title} className="flex gap-3">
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
                        <span className="block text-[var(--muted)]">Le tocaba</span>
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
                      <p className="mt-2 text-xs text-[var(--muted)]">{item.note}</p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
