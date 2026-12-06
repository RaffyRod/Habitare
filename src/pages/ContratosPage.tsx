import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  inputClassName,
  selectClassName,
} from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import type { TenantDto } from "../types/tenant";

type ContractFilter = "all" | "with" | "without" | "expired";

function daysUntil(iso: string | null): number | null {
  if (!iso) return null;
  const exp = new Date(iso).getTime();
  if (!Number.isFinite(exp)) return null;
  return (exp - Date.now()) / (1000 * 60 * 60 * 24);
}

function contractStatus(t: TenantDto): "with" | "without" | "expired" {
  if (!t.contractExpiresOn) return "without";
  const d = daysUntil(t.contractExpiresOn);
  if (d != null && d < 0) return "expired";
  return "with";
}

/**
 * Contract desk: which tenants have a contract date and which do not.
 */
export function ContratosPage() {
  const { token } = useAuth();
  const toast = useToast();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [filter, setFilter] = useState<ContractFilter>("all");
  const [query, setQuery] = useState("");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    let cancelled = false;
    void apiRequest<{ items: TenantDto[] }>("/api/tenants", { token })
      .then((data) => {
        if (!cancelled) setTenants(data.items.filter((t) => t.isActive));
      })
      .catch(() => {
        if (!cancelled) {
          setError("No se pudieron cargar los inquilinos");
          toast.error("No se pudieron cargar los contratos");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [token, toast]);

  const stats = useMemo(() => {
    let withC = 0;
    let without = 0;
    let expired = 0;
    for (const t of tenants) {
      const s = contractStatus(t);
      if (s === "with") withC += 1;
      else if (s === "expired") expired += 1;
      else without += 1;
    }
    return { withC, without, expired, total: tenants.length };
  }, [tenants]);

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tenants
      .filter((t) => {
        const s = contractStatus(t);
        if (filter === "with" && s !== "with") return false;
        if (filter === "without" && s !== "without") return false;
        if (filter === "expired" && s !== "expired") return false;
        if (!q) return true;
        return (
          t.fullName.toLowerCase().includes(q) ||
          t.apartment.toLowerCase().includes(q) ||
          t.section.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.fullName.localeCompare(b.fullName, "es"));
  }, [tenants, filter, query]);

  return (
    <div>
      <PageHeader
        title="Manejo de contratos"
        description="Inquilinos con contrato, sin fecha de vencimiento, o vencidos"
        actions={
          <Link to="/inquilinos">
            <BtnGhost type="button">Ir a inquilinos</BtnGhost>
          </Link>
        }
      />

      <div className="mb-4 grid gap-3 sm:grid-cols-4">
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
          <div className="text-xs text-[var(--muted)]">Activos</div>
          <div className="font-brand text-2xl font-semibold">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
          <div className="text-xs text-[var(--muted)]">Con contrato</div>
          <div className="font-brand text-2xl font-semibold text-[var(--green-700)]">
            {stats.withC}
          </div>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
          <div className="text-xs text-[var(--muted)]">Sin contrato</div>
          <div className="font-brand text-2xl font-semibold">{stats.without}</div>
        </div>
        <div className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] p-4 shadow-soft">
          <div className="text-xs text-[var(--muted)]">Vencidos</div>
          <div className="font-brand text-2xl font-semibold text-red-700">
            {stats.expired}
          </div>
        </div>
      </div>

      <Panel>
        <PanelHead
          title="Tabla de contratos"
          meta={
            <StatusPill tone="info">
              {rows.length} visible · {stats.total} activos
            </StatusPill>
          }
        />
        <PanelBody>
          {error ? (
            <p className="mb-3 text-sm text-red-700" role="alert">
              {error}
            </p>
          ) : null}
          <div className="mb-4 grid gap-3 sm:grid-cols-2">
            <Field label="Buscar" htmlFor="c-q">
              <input
                id="c-q"
                className={inputClassName()}
                placeholder="Nombre, sección o apto…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </Field>
            <Field label="Estado de contrato" htmlFor="c-f">
              <select
                id="c-f"
                className={selectClassName()}
                value={filter}
                onChange={(e) => setFilter(e.target.value as ContractFilter)}
              >
                <option value="all">Todos</option>
                <option value="with">Con contrato</option>
                <option value="without">Sin contrato</option>
                <option value="expired">Vencidos</option>
              </select>
            </Field>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-3">Inquilino</th>
                  <th className="px-3 py-3">Unidad</th>
                  <th className="px-3 py-3 text-right">Monto alquiler</th>
                  <th className="px-3 py-3 text-right">Vence</th>
                  <th className="px-3 py-3 text-center">Contrato</th>
                  <th className="px-3 py-3" />
                </tr>
              </thead>
              <tbody>
                {rows.map((t) => {
                  const status = contractStatus(t);
                  return (
                    <tr key={t.id} className="border-t border-[var(--line)]">
                      <td className="px-3 py-3 whitespace-nowrap font-semibold">
                        {t.fullName}
                      </td>
                      <td className="px-3 py-3">
                        {t.section}-{t.apartment}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums">
                        RD$ {t.rentAmount.toLocaleString("es-DO")}
                      </td>
                      <td className="px-3 py-3 text-right tabular-nums text-[var(--muted)]">
                        {t.contractExpiresOn
                          ? new Date(t.contractExpiresOn).toLocaleDateString(
                              "es-DO",
                            )
                          : "—"}
                      </td>
                      <td className="px-3 py-3 text-center">
                        {status === "with" ? (
                          <StatusPill tone="ok">Con contrato</StatusPill>
                        ) : status === "expired" ? (
                          <StatusPill tone="bad">Vencido</StatusPill>
                        ) : (
                          <StatusPill tone="warn">Sin contrato</StatusPill>
                        )}
                      </td>
                      <td className="px-3 py-3 text-right">
                        <Link
                          className="text-sm font-semibold text-[var(--green-700)] underline-offset-2 hover:underline"
                          to={`/inquilinos`}
                        >
                          Gestionar
                        </Link>
                      </td>
                    </tr>
                  );
                })}
                {rows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={6}
                      className="px-3 py-8 text-center text-[var(--muted)]"
                    >
                      No hay inquilinos con ese filtro
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </div>
        </PanelBody>
      </Panel>
    </div>
  );
}
