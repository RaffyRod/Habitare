import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import {
  AptBadge,
  BtnGhost,
  BtnPrimary,
  inputClassName,
  PageHeader,
  Panel,
  PanelBody,
  selectClassName,
} from "../components/ui";
import { matchesReceiptSearch } from "../lib/receiptNumber";

const week2 = [
  {
    number: "MR/0012026",
    apt: "1A",
    name: "Frank Encarnacion Pérez",
    type: "Alquiler",
    amount: "RD$ 10,000",
    method: "Transferencia",
    status: "Pagado" as const,
  },
  {
    number: "MR/0012026",
    apt: "2A",
    name: "Raúl Peguero",
    type: "Alquiler",
    amount: "RD$ 10,000",
    method: "Efectivo",
    status: "Pagado" as const,
  },
  {
    number: "MR/0022026",
    apt: "1B",
    name: "Luis Luzon",
    type: "Alquiler",
    amount: "RD$ 10,000",
    method: "Transferencia",
    status: "Parcial" as const,
  },
];

export function HistorialPage() {
  const [query, setQuery] = useState("");

  const filtered = useMemo(
    () =>
      week2.filter((row) =>
        matchesReceiptSearch(query, {
          number: row.number,
          tenantName: row.name,
          apartment: row.apt,
        }),
      ),
    [query],
  );

  return (
    <div>
      <PageHeader
        title="Historial de recibos"
        description="Busca por inquilino + nº único (ej. Frank MR/0012026) · agrupa por mes y semana"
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
              placeholder="Buscar por inquilino + nº recibo (MR/0012026), apt…"
              aria-label="Buscar recibos"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
            <select className={selectClassName()} aria-label="Año" defaultValue="2026">
              <option>2026</option>
              <option>2025</option>
            </select>
            <select
              className={selectClassName()}
              aria-label="Mes"
              defaultValue="Noviembre"
            >
              <option>Todos los meses</option>
              <option>Noviembre</option>
              <option>Diciembre</option>
            </select>
            <select
              className={selectClassName()}
              aria-label="Semana"
              defaultValue="Semana 2"
            >
              <option>Todas las semanas</option>
              <option>Semana 1</option>
              <option>Semana 2</option>
              <option>Semana 3</option>
              <option>Semana 4</option>
            </select>
            <select
              className={selectClassName()}
              aria-label="Tipo"
              defaultValue="Tipo: Alquiler"
            >
              <option>Tipo: Alquiler</option>
              <option>Mantenimiento</option>
              <option>Servicios</option>
              <option>Todos</option>
            </select>
            <select
              className={selectClassName()}
              aria-label="Estado"
              defaultValue="Estado: todos"
            >
              <option>Estado: todos</option>
              <option>Pagado</option>
              <option>Parcial</option>
              <option>Pendiente</option>
            </select>
          </div>

          <div className="mb-4 flex flex-wrap items-center gap-2 text-xs font-bold">
            {query ? (
              <span className="rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
                Buscar: {query}
              </span>
            ) : null}
            <span className="rounded-full bg-[var(--green-700)]/10 px-2.5 py-1">
              Noviembre 2026
            </span>
            <BtnGhost
              type="button"
              className="!px-3 !py-1.5 text-xs"
              onClick={() => setQuery("")}
            >
              Limpiar
            </BtnGhost>
            <span className="font-semibold text-[var(--muted)]">
              {filtered.length} recibos visibles
            </span>
          </div>

          <details open className="rounded-xl border border-[var(--line)]">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3 font-brand text-lg font-semibold">
              <span>Noviembre 2026</span>
              <span className="text-sm font-semibold text-[var(--muted)]">
                {filtered.length} recibos
              </span>
            </summary>
            <div className="border-t border-[var(--line)] px-3 pb-3">
              <details open className="mt-2 rounded-lg bg-black/[0.02] dark:bg-white/[0.03]">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-bold">
                  <span>Semana 2 · 08–14 nov</span>
                  <span className="text-[var(--muted)]">{filtered.length} recibos</span>
                </summary>
                <div className="overflow-x-auto px-2 pb-2">
                  <table className="w-full min-w-[760px] text-sm">
                    <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                      <tr>
                        <th className="px-2 py-2">Nº</th>
                        <th className="px-2 py-2">Apt</th>
                        <th className="px-2 py-2">Inquilino</th>
                        <th className="px-2 py-2">Tipo</th>
                        <th className="px-2 py-2 text-right">Monto</th>
                        <th className="px-2 py-2">Pago</th>
                        <th className="px-2 py-2 text-center">Estado</th>
                        <th className="px-2 py-2" />
                      </tr>
                    </thead>
                    <tbody>
                      {filtered.map((row) => (
                        <tr
                          key={`${row.number}-${row.apt}`}
                          className="border-t border-[var(--line)]"
                        >
                          <td className="px-2 py-2 whitespace-nowrap font-semibold tabular-nums">
                            {row.number}
                          </td>
                          <td className="px-2 py-2">
                            <AptBadge>{row.apt}</AptBadge>
                          </td>
                          <td className="px-2 py-2 whitespace-nowrap">{row.name}</td>
                          <td className="px-2 py-2">{row.type}</td>
                          <td className="px-2 py-2 text-right font-semibold tabular-nums">
                            {row.amount}
                          </td>
                          <td className="px-2 py-2">{row.method}</td>
                          <td className="px-2 py-2 text-center">
                            <StatusPill
                              tone={row.status === "Pagado" ? "ok" : "warn"}
                            >
                              {row.status}
                            </StatusPill>
                          </td>
                          <td className="px-2 py-2 text-right whitespace-nowrap">
                            <Link
                              to="/recibo"
                              className="mr-2 inline-block rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                            >
                              Ver
                            </Link>
                            <Link
                              to="/recibo?print=1"
                              className="inline-block rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                            >
                              PDF
                            </Link>
                          </td>
                        </tr>
                      ))}
                      {filtered.length === 0 ? (
                        <tr>
                          <td
                            colSpan={8}
                            className="px-2 py-6 text-center text-[var(--muted)]"
                          >
                            Sin resultados para esa búsqueda de inquilino + nº
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
              </details>
            </div>
          </details>
        </PanelBody>
      </Panel>
    </div>
  );
}
