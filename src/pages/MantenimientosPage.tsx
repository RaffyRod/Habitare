import { useCallback, useEffect, useMemo, useState } from "react";
import { StatusPill } from "../components/StatusPill";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  FormSection,
  MoneyInput,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  filterSelectClassName,
  inputClassName,
  selectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { userHas } from "../lib/auth";
import { formatRd } from "../lib/money";
import type { TenantDto } from "../types/tenant";

type Scope = "apartment" | "area" | "tenant";
type PeriodKind = "week" | "month" | "year";

type MaintenanceDto = {
  id: string;
  title: string;
  description: string | null;
  cost: number;
  scope: Scope;
  section: string | null;
  apartment: string | null;
  areaName: string | null;
  tenantId: string | null;
  periodKind: PeriodKind;
  periodYear: number;
  periodMonth: number | null;
  periodWeek: number | null;
  performedOn: string;
  createdAt: string;
};

const MONTHS = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
];

function scopeLabel(r: MaintenanceDto): string {
  if (r.scope === "area") return r.areaName ?? "Área común";
  if (r.scope === "tenant") return `Ubicación · ${r.apartment ?? "—"}`;
  return `Apto ${r.apartment ?? "—"}`;
}

function periodLabel(r: MaintenanceDto): string {
  if (r.periodKind === "year") return String(r.periodYear);
  if (r.periodKind === "month") {
    const m = r.periodMonth ? MONTHS[r.periodMonth - 1] : "—";
    return `${m} ${r.periodYear}`;
  }
  return `Semana ${r.periodWeek ?? "—"} · ${MONTHS[(r.periodMonth ?? 1) - 1]} ${r.periodYear}`;
}

export function MantenimientosPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const canDelete = userHas(user, "maintenance.delete");
  const canCreate = userHas(user, "maintenance.create");
  const now = new Date();

  const [items, setItems] = useState<MaintenanceDto[]>([]);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(false);

  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterKind, setFilterKind] = useState<PeriodKind | "">("");

  const [form, setForm] = useState({
    title: "",
    description: "",
    cost: "0",
    scope: "apartment" as Scope,
    section: "A",
    apartment: "",
    areaName: "",
    tenantId: "",
    periodKind: "month" as PeriodKind,
    periodYear: now.getFullYear(),
    periodMonth: now.getMonth() + 1,
    periodWeek: 1,
    performedOn: now.toISOString().slice(0, 10),
  });

  const load = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams();
    params.set("periodYear", String(filterYear));
    if (filterKind) params.set("periodKind", filterKind);
    const [maint, ten] = await Promise.all([
      apiRequest<{ items: MaintenanceDto[] }>(
        `/api/maintenance?${params.toString()}`,
        { token },
      ),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
    ]);
    setItems(maint.items);
    setTenants(ten.items);
  }, [token, filterYear, filterKind]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  const totalCost = useMemo(
    () => items.reduce((sum, r) => sum + Number(r.cost), 0),
    [items],
  );

  async function save() {
    if (!token) return;
    setBusy(true);
    setError(null);
    await apiRequest("/api/maintenance", {
      method: "POST",
      token,
      body: {
        title: form.title,
        description: form.description || null,
        cost: Number(form.cost),
        scope: form.scope,
        section: form.scope === "apartment" ? form.section : null,
        apartment: form.scope === "apartment" ? form.apartment : null,
        areaName: form.scope === "area" ? form.areaName : null,
        tenantId: form.scope === "tenant" ? form.tenantId : null,
        periodKind: form.periodKind,
        periodYear: form.periodYear,
        periodMonth:
          form.periodKind === "year" ? null : form.periodMonth,
        periodWeek:
          form.periodKind === "week" ? form.periodWeek : null,
        performedOn: form.performedOn,
      },
    });
    toast.success("Gasto de mantenimiento registrado (inversión)");
    setShowForm(false);
    setForm((p) => ({
      ...p,
      title: "",
      description: "",
      cost: "0",
      apartment: "",
      areaName: "",
    }));
    await load();
    setBusy(false);
  }

  async function remove(id: string) {
    if (!token || !canDelete) return;
    setBusy(true);
    setError(null);
    await apiRequest(`/api/maintenance/${id}`, {
      method: "DELETE",
      token,
    });
    toast.success("Reporte eliminado");
    await load();
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title="Mantenimientos"
        description="Contabilidad de inversión del residencial · no se cobra al inquilino · por apto, área o ubicación"
        actions={
          canCreate ? (
            <BtnPrimary type="button" onClick={() => setShowForm((v) => !v)}>
              {showForm ? "Cerrar formulario" : "Registrar gasto"}
            </BtnPrimary>
          ) : null
        }
      />

      {error ? (
        <p className="mb-3 text-sm font-semibold text-red-700">{error}</p>
      ) : null}

      {showForm ? (
        <Panel className="mb-4">
          <PanelHead title="Registrar gasto / inversión" />
          <PanelBody>
            <p className="mb-4 text-sm text-[var(--muted)]">
              Esto contabiliza lo que inviertes en el residencial (reparaciones,
              mejoras, áreas comunes). No genera cobro ni recibo al inquilino.
            </p>
            <form
              className="grid gap-4"
              onSubmit={(e) => {
                e.preventDefault();
                void save().catch((err: Error) => {
                  setError(err.message);
                  toast.error(err.message);
                  setBusy(false);
                });
              }}
            >
              <FormSection title="Detalle del gasto">
                <div className="grid gap-3 sm:grid-cols-2">
                  <Field label="Título" htmlFor="m-title" className="sm:col-span-2">
                    <input
                      id="m-title"
                      className={inputClassName()}
                      value={form.title}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, title: e.target.value }))
                      }
                      placeholder="Ej. Cambio de bomba, pintura pasillo…"
                      required
                    />
                  </Field>
                  <Field label="Descripción" htmlFor="m-desc" className="sm:col-span-2">
                    <input
                      id="m-desc"
                      className={inputClassName()}
                      value={form.description}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, description: e.target.value }))
                      }
                      placeholder="Detalle interno del trabajo o factura"
                    />
                  </Field>
                  <Field label="Inversión / gasto (RD$)" htmlFor="m-cost">
                    <MoneyInput
                      id="m-cost"
                      value={form.cost}
                      onChange={(v) => setForm((p) => ({ ...p, cost: v }))}
                    />
                  </Field>
                  <Field label="Realizado el" htmlFor="m-date">
                    <input
                      id="m-date"
                      type="date"
                      className={inputClassName()}
                      value={form.performedOn}
                      onChange={(e) =>
                        setForm((p) => ({ ...p, performedOn: e.target.value }))
                      }
                      required
                    />
                  </Field>
                </div>
              </FormSection>

              <FormSection title="Dónde se invirtió">
                <div className="grid gap-3 sm:grid-cols-3">
                  <Field label="Ubicación" htmlFor="m-scope">
                    <select
                      id="m-scope"
                      className={selectClassName()}
                      value={form.scope}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          scope: e.target.value as Scope,
                        }))
                      }
                    >
                      <option value="apartment">Apartamento</option>
                      <option value="area">Área común</option>
                      <option value="tenant">Unidad ocupada (referencia)</option>
                    </select>
                  </Field>
                  {form.scope === "apartment" ? (
                    <>
                      <Field label="Sección" htmlFor="m-sec">
                        <input
                          id="m-sec"
                          className={inputClassName()}
                          value={form.section}
                          onChange={(e) =>
                            setForm((p) => ({ ...p, section: e.target.value }))
                          }
                          required
                        />
                      </Field>
                      <Field label="Apartamento" htmlFor="m-apt">
                        <input
                          id="m-apt"
                          className={inputClassName()}
                          value={form.apartment}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              apartment: e.target.value,
                            }))
                          }
                          required
                        />
                      </Field>
                    </>
                  ) : null}
                  {form.scope === "area" ? (
                    <Field label="Área" htmlFor="m-area" className="sm:col-span-2">
                      <input
                        id="m-area"
                        className={inputClassName()}
                        value={form.areaName}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, areaName: e.target.value }))
                        }
                        placeholder="Lobby, pasillo B, cisterna…"
                        required
                      />
                    </Field>
                  ) : null}
                  {form.scope === "tenant" ? (
                    <Field
                      label="Unidad (solo referencia de ubicación)"
                      htmlFor="m-tenant"
                      className="sm:col-span-2"
                    >
                      <select
                        id="m-tenant"
                        className={selectClassName()}
                        value={form.tenantId}
                        onChange={(e) =>
                          setForm((p) => ({ ...p, tenantId: e.target.value }))
                        }
                        required
                      >
                        <option value="">Seleccionar…</option>
                        {tenants.map((t) => (
                          <option key={t.id} value={t.id}>
                            {t.apartment} · {t.fullName}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                </div>
                <p className="text-xs text-[var(--muted)]">
                  La ubicación es para tu control de inversión. No implica cobro
                  al inquilino.
                </p>
              </FormSection>

              <FormSection title="Periodo">
                <div className="grid gap-3 sm:grid-cols-4">
                  <Field label="Tipo periodo" htmlFor="m-pk">
                    <select
                      id="m-pk"
                      className={selectClassName()}
                      value={form.periodKind}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          periodKind: e.target.value as PeriodKind,
                        }))
                      }
                    >
                      <option value="month">Mes</option>
                      <option value="week">Semana</option>
                      <option value="year">Año</option>
                    </select>
                  </Field>
                  <Field label="Año" htmlFor="m-year">
                    <input
                      id="m-year"
                      type="number"
                      className={inputClassName()}
                      value={form.periodYear}
                      onChange={(e) =>
                        setForm((p) => ({
                          ...p,
                          periodYear: Number(e.target.value),
                        }))
                      }
                      required
                    />
                  </Field>
                  {form.periodKind !== "year" ? (
                    <Field label="Mes" htmlFor="m-month">
                      <select
                        id="m-month"
                        className={selectClassName()}
                        value={form.periodMonth}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            periodMonth: Number(e.target.value),
                          }))
                        }
                      >
                        {MONTHS.map((m, i) => (
                          <option key={m} value={i + 1}>
                            {m}
                          </option>
                        ))}
                      </select>
                    </Field>
                  ) : null}
                  {form.periodKind === "week" ? (
                    <Field label="Semana (1–53)" htmlFor="m-week">
                      <input
                        id="m-week"
                        type="number"
                        min={1}
                        max={53}
                        className={inputClassName()}
                        value={form.periodWeek}
                        onChange={(e) =>
                          setForm((p) => ({
                            ...p,
                            periodWeek: Number(e.target.value),
                          }))
                        }
                        required
                      />
                    </Field>
                  ) : null}
                </div>
              </FormSection>

              <div className="flex flex-wrap gap-2">
                <BtnPrimary type="submit" disabled={busy}>
                  Guardar inversión
                </BtnPrimary>
                <BtnGhost type="button" onClick={() => setShowForm(false)}>
                  Cancelar
                </BtnGhost>
              </div>
            </form>
          </PanelBody>
        </Panel>
      ) : null}

      <Panel>
        <PanelHead
          title="Historial de inversión en mantenimiento"
          meta={
            <StatusPill tone="info">
              Inversión filtrada · {formatRd(totalCost)}
            </StatusPill>
          }
          actions={
            <>
              <select
                className={filterSelectClassName()}
                value={filterYear}
                onChange={(e) => setFilterYear(Number(e.target.value))}
                aria-label="Filtrar año"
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
                value={filterKind}
                onChange={(e) =>
                  setFilterKind(e.target.value as PeriodKind | "")
                }
                aria-label="Filtrar tipo periodo"
              >
                <option value="">Todos</option>
                <option value="month">Mes</option>
                <option value="week">Semana</option>
                <option value="year">Año</option>
              </select>
            </>
          }
        />
        <PanelBody className="!py-3">
          <div className="overflow-x-auto">
            <table className="w-full table-fixed text-sm">
              <colgroup>
                <col className="w-[7.5rem]" />
                <col />
                <col className="w-[9rem]" />
                <col className="w-[10rem]" />
                <col className="w-[7.5rem]" />
                {canDelete ? <col className="w-[5.5rem]" /> : null}
              </colgroup>
              <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                <tr>
                  <th className="px-2 py-2">Fecha</th>
                  <th className="px-2 py-2">Concepto</th>
                  <th className="px-2 py-2">Ubicación</th>
                  <th className="px-2 py-2">Periodo</th>
                  <th className="px-2 py-2 text-right">Inversión</th>
                  {canDelete ? <th className="px-2 py-2" /> : null}
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.id} className="border-t border-[var(--line)]">
                    <td className="px-2 py-2 tabular-nums">{r.performedOn}</td>
                    <td className="px-2 py-2">
                      <strong>{r.title}</strong>
                      {r.description ? (
                        <p className="text-xs text-[var(--muted)]">
                          {r.description}
                        </p>
                      ) : null}
                    </td>
                    <td className="px-2 py-2">{scopeLabel(r)}</td>
                    <td className="px-2 py-2">{periodLabel(r)}</td>
                    <td className="px-2 py-2 text-right font-semibold tabular-nums">
                      {formatRd(r.cost)}
                    </td>
                    {canDelete ? (
                      <td className="px-2 py-2 text-right">
                        <button
                          type="button"
                          className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                          disabled={busy}
                          onClick={() => {
                            void remove(r.id).catch((err: Error) => {
                              setError(err.message);
                              toast.error(err.message);
                              setBusy(false);
                            });
                          }}
                        >
                          Borrar
                        </button>
                      </td>
                    ) : null}
                  </tr>
                ))}
                {items.length === 0 ? (
                  <tr>
                    <td
                      colSpan={canDelete ? 6 : 5}
                      className="px-2 py-5 text-center text-[var(--muted)]"
                    >
                      No hay gastos de inversión para este filtro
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
