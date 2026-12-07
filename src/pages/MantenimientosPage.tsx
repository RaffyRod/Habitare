import { useCallback, useEffect, useMemo, useState } from "react";
import { LegalExpensesPanel } from "../components/LegalExpensesPanel";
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
import {
  CATEGORY_OPTIONS,
  STATUS_COLUMNS,
  categoryLabel,
  statusLabel,
  type MaintenanceCategory,
  type MaintenanceStatus,
} from "../lib/maintenanceLabels";
import { formatRd } from "../lib/money";
import type { TenantDto } from "../types/tenant";

type Scope = "apartment" | "area" | "tenant" | "infrastructure";
type PeriodKind = "week" | "month" | "year";
type ViewMode = "registro" | "board";
type InversionTab = "maint" | "legal";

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
  status: MaintenanceStatus;
  category: MaintenanceCategory;
  boardOrder: number;
  createdAt: string;
  updatedAt?: string;
};

type HistoryEvent = {
  id: string;
  maintenanceId: string;
  eventType: string;
  summary: string;
  fromValue: string | null;
  toValue: string | null;
  actorUsername: string | null;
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
  if (r.scope === "infrastructure") {
    return r.areaName ?? "Infraestructura";
  }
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

function emptyForm(now: Date) {
  return {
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
    category: "general" as MaintenanceCategory,
  };
}

export function MantenimientosPage() {
  const { token, user } = useAuth();
  const toast = useToast();
  const canDelete = userHas(user, "maintenance.delete");
  const canCreate = userHas(user, "maintenance.create");
  const now = new Date();

  const [inversionTab, setInversionTab] = useState<InversionTab>("maint");
  const [legalComposerSignal, setLegalComposerSignal] = useState(0);
  const [view, setView] = useState<ViewMode>("registro");
  const [items, setItems] = useState<MaintenanceDto[]>([]);
  const [legalCount, setLegalCount] = useState(0);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [showForm, setShowForm] = useState(true);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryEvent[]>([]);
  const [historyBusy, setHistoryBusy] = useState(false);
  const [dragId, setDragId] = useState<string | null>(null);
  const [categoryFilter, setCategoryFilter] = useState<
    MaintenanceCategory | ""
  >("");
  const [listFilter, setListFilter] = useState<"all" | "board" | "archived">(
    "all",
  );

  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterKind, setFilterKind] = useState<PeriodKind | "">("");
  const [form, setForm] = useState(() => emptyForm(now));

  const load = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams();
    params.set("periodYear", String(filterYear));
    if (filterKind) params.set("periodKind", filterKind);
    const [maint, ten, legal] = await Promise.all([
      apiRequest<{ items: MaintenanceDto[] }>(
        `/api/maintenance?${params.toString()}`,
        { token },
      ),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
      apiRequest<{ items: { id: string }[] }>("/api/legal-expenses", {
        token,
      }),
    ]);
    setItems(
      maint.items.map((r) => ({
        ...r,
        status: r.status ?? "todo",
        category: r.category ?? "general",
        boardOrder: r.boardOrder ?? 0,
      })),
    );
    setTenants(ten.items);
    setLegalCount(legal.items.length);
  }, [token, filterYear, filterKind]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  const selected = items.find((i) => i.id === selectedId) ?? null;

  const loadHistory = useCallback(
    async (id: string) => {
      if (!token) return;
      setHistoryBusy(true);
      const data = await apiRequest<{ items: HistoryEvent[] }>(
        `/api/maintenance/${id}/history`,
        { token },
      );
      setHistory(data.items);
      setHistoryBusy(false);
    },
    [token],
  );

  useEffect(() => {
    if (!selectedId || view !== "board") {
      setHistory([]);
      return;
    }
    void loadHistory(selectedId).catch((err: Error) => {
      setHistoryBusy(false);
      toast.error(err.message);
    });
  }, [selectedId, view, loadHistory, toast]);

  const filteredItems = useMemo(() => {
    let list = items;
    if (categoryFilter) {
      list = list.filter((i) => i.category === categoryFilter);
    }
    return list;
  }, [items, categoryFilter]);

  const boardItems = useMemo(
    () => filteredItems.filter((i) => i.status !== "archived"),
    [filteredItems],
  );

  const registroItems = useMemo(() => {
    if (listFilter === "archived") {
      return filteredItems.filter((i) => i.status === "archived");
    }
    if (listFilter === "board") {
      return filteredItems.filter((i) => i.status !== "archived");
    }
    return filteredItems;
  }, [filteredItems, listFilter]);

  const totalCost = useMemo(
    () => filteredItems.reduce((sum, r) => sum + Number(r.cost), 0),
    [filteredItems],
  );

  function resetForm() {
    setForm(emptyForm(now));
  }

  async function save(status: "todo" | "archived") {
    if (!token) return;
    setBusy(true);
    setError(null);
    const created = await apiRequest<MaintenanceDto>("/api/maintenance", {
      method: "POST",
      token,
      body: {
        title: form.title,
        description: form.description || null,
        cost: Number(form.cost),
        scope: form.scope,
        section: form.scope === "apartment" ? form.section : null,
        apartment: form.scope === "apartment" ? form.apartment : null,
        areaName:
          form.scope === "area" || form.scope === "infrastructure"
            ? form.areaName
            : null,
        tenantId: form.scope === "tenant" ? form.tenantId : null,
        periodKind: form.periodKind,
        periodYear: form.periodYear,
        periodMonth: form.periodKind === "year" ? null : form.periodMonth,
        periodWeek: form.periodKind === "week" ? form.periodWeek : null,
        performedOn: form.performedOn,
        status,
        category: form.category,
      },
    });
    if (status === "archived") {
      toast.success("Guardado en archivo · puedes enviarlo al tablero después");
      setView("registro");
    } else {
      toast.success("Enviado al tablero · Por hacer");
      setSelectedId(created.id);
      setView("board");
    }
    resetForm();
    await load();
    setBusy(false);
  }

  async function moveCard(id: string, status: MaintenanceStatus) {
    if (!token || !canCreate) return;
    const current = items.find((i) => i.id === id);
    if (!current || current.status === status) return;
    setBusy(true);
    setItems((prev) => prev.map((i) => (i.id === id ? { ...i, status } : i)));
    await apiRequest(`/api/maintenance/${id}`, {
      method: "PATCH",
      token,
      body: { status, boardOrder: Date.now() % 1_000_000 },
    });
    toast.success(
      status === "archived"
        ? "Archivado para después"
        : `Movido a ${statusLabel(status)}`,
    );
    if (selectedId === id && view === "board") {
      await loadHistory(id);
    }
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
    toast.success("Registro eliminado");
    if (selectedId === id) setSelectedId(null);
    await load();
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title="Inversión"
        description="Mantenimiento del residencial y gastos legales por inquilino"
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {inversionTab === "maint" ? (
              <div className="inline-flex rounded-xl border border-[var(--line)] p-1">
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    view === "registro"
                      ? "bg-[var(--green-800)] text-white"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => {
                    setView("registro");
                    setShowForm(true);
                  }}
                >
                  Registro
                </button>
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    view === "board"
                      ? "bg-[var(--green-800)] text-white"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => setView("board")}
                >
                  Tablero
                </button>
              </div>
            ) : null}
            {inversionTab === "legal" && canCreate ? (
              <BtnPrimary
                type="button"
                onClick={() => setLegalComposerSignal((n) => n + 1)}
              >
                Nuevo gasto legal
              </BtnPrimary>
            ) : null}
            {inversionTab === "maint" && canCreate && view === "registro" ? (
              <BtnPrimary type="button" onClick={() => setShowForm((v) => !v)}>
                {showForm ? "Ocultar formulario" : "Registrar gasto"}
              </BtnPrimary>
            ) : null}
            {inversionTab === "maint" && canCreate && view === "board" ? (
              <BtnPrimary
                type="button"
                onClick={() => {
                  setView("registro");
                  setShowForm(true);
                }}
              >
                + Nuevo registro
              </BtnPrimary>
            ) : null}
          </div>
        }
      />

      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-white px-4 py-3.5 dark:bg-[#101a16]">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="m-0 text-[0.72rem] font-extrabold tracking-wider text-[var(--gold-600)] uppercase">
              Vista principal
            </p>
            <h2 className="font-brand m-0 mt-1 text-[1.35rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              ¿Qué quieres gestionar?
            </h2>
          </div>
          <div
            className="inline-flex h-[52px] items-stretch gap-1 rounded-2xl border border-[var(--line)] p-1"
            style={{
              background: "color-mix(in srgb, var(--muted) 10%, transparent)",
            }}
            role="tablist"
            aria-label="Tipo de inversión"
          >
            {(
              [
                ["maint", "Mantenimientos", items.length],
                ["legal", "Gastos legales", legalCount],
              ] as const
            ).map(([tab, label, count]) => {
              const on = inversionTab === tab;
              return (
                <button
                  key={tab}
                  type="button"
                  role="tab"
                  aria-selected={on}
                  className={`inline-flex items-center gap-2 rounded-xl px-4 text-[0.95rem] font-extrabold whitespace-nowrap ${
                    on
                      ? "bg-white text-[var(--green-800)] shadow-[0_8px_18px_rgba(6,38,28,0.14)] dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                      : "text-[var(--muted)]"
                  }`}
                  onClick={() => setInversionTab(tab)}
                >
                  {label}
                  <span className="rounded-full bg-black/5 px-2 py-0.5 text-[0.7rem] font-extrabold tabular-nums dark:bg-white/10">
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {inversionTab === "legal" ? (
        token ? (
          <LegalExpensesPanel
            token={token}
            tenants={tenants}
            canCreate={canCreate}
            canDelete={canDelete}
            openComposerSignal={legalComposerSignal}
            onCountChange={setLegalCount}
          />
        ) : null
      ) : (
        <>
          {error ? (
            <p className="mb-3 text-sm font-semibold text-red-700">{error}</p>
          ) : null}

          {view === "registro" && showForm && canCreate ? (
            <Panel className="mb-4">
              <PanelHead title="Registrar gasto / inversión" />
              <PanelBody>
                <p className="mb-4 text-sm text-[var(--muted)]">
                  Contabiliza lo que inviertes en el residencial. Luego puedes
                  enviarlo al tablero Kanban o archivarlo para retomarlo
                  después. No genera cobro ni recibo al inquilino.
                </p>
                <form
                  className="grid gap-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                  }}
                >
                  <FormSection title="Detalle del gasto">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label="Título"
                        htmlFor="m-title"
                        className="sm:col-span-2"
                      >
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
                      <Field
                        label="Descripción"
                        htmlFor="m-desc"
                        className="sm:col-span-2"
                      >
                        <input
                          id="m-desc"
                          className={inputClassName()}
                          value={form.description}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              description: e.target.value,
                            }))
                          }
                          placeholder="Detalle interno del trabajo o factura"
                        />
                      </Field>
                      <Field label="Categoría" htmlFor="m-cat">
                        <select
                          id="m-cat"
                          className={selectClassName()}
                          value={form.category}
                          onChange={(e) =>
                            setForm((p) => ({
                              ...p,
                              category: e.target.value as MaintenanceCategory,
                            }))
                          }
                        >
                          {CATEGORY_OPTIONS.map((c) => (
                            <option key={c.id} value={c.id}>
                              {c.label}
                            </option>
                          ))}
                        </select>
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
                            setForm((p) => ({
                              ...p,
                              performedOn: e.target.value,
                            }))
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
                          <option value="infrastructure">
                            Infraestructura
                          </option>
                          <option value="tenant">
                            Unidad ocupada (referencia)
                          </option>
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
                                setForm((p) => ({
                                  ...p,
                                  section: e.target.value,
                                }))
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
                              placeholder="3B"
                              required
                            />
                          </Field>
                        </>
                      ) : null}
                      {form.scope === "area" ||
                      form.scope === "infrastructure" ? (
                        <Field
                          label={
                            form.scope === "area" ? "Área" : "Infraestructura"
                          }
                          htmlFor="m-area"
                          className="sm:col-span-2"
                        >
                          <input
                            id="m-area"
                            className={inputClassName()}
                            value={form.areaName}
                            onChange={(e) =>
                              setForm((p) => ({
                                ...p,
                                areaName: e.target.value,
                              }))
                            }
                            placeholder={
                              form.scope === "area"
                                ? "Lobby, pasillo B, cisterna…"
                                : "Tablero eléctrico, bomba, tubería principal…"
                            }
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
                              setForm((p) => ({
                                ...p,
                                tenantId: e.target.value,
                              }))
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
                      La ubicación es para tu control de inversión. No implica
                      cobro al inquilino.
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
                    <BtnPrimary
                      type="button"
                      disabled={busy || !form.title.trim()}
                      onClick={() => {
                        void save("todo").catch((err: Error) => {
                          setError(err.message);
                          toast.error(err.message);
                          setBusy(false);
                        });
                      }}
                    >
                      Enviar al tablero
                    </BtnPrimary>
                    <BtnGhost
                      type="button"
                      disabled={busy || !form.title.trim()}
                      onClick={() => {
                        void save("archived").catch((err: Error) => {
                          setError(err.message);
                          toast.error(err.message);
                          setBusy(false);
                        });
                      }}
                    >
                      Archivar para después
                    </BtnGhost>
                    <BtnGhost
                      type="button"
                      onClick={() => {
                        resetForm();
                        setShowForm(false);
                      }}
                    >
                      Cancelar
                    </BtnGhost>
                  </div>
                </form>
              </PanelBody>
            </Panel>
          ) : null}

          <div className="mb-3 flex flex-wrap items-center gap-2">
            <select
              className={filterSelectClassName()}
              value={filterYear}
              onChange={(e) => setFilterYear(Number(e.target.value))}
              aria-label="Filtrar año"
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
              value={categoryFilter}
              onChange={(e) =>
                setCategoryFilter(e.target.value as MaintenanceCategory | "")
              }
              aria-label="Filtrar categoría"
            >
              <option value="">Todas las categorías</option>
              {CATEGORY_OPTIONS.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.label}
                </option>
              ))}
            </select>
            {view === "registro" ? (
              <select
                className={filterSelectClassName()}
                value={listFilter}
                onChange={(e) =>
                  setListFilter(e.target.value as "all" | "board" | "archived")
                }
                aria-label="Filtrar estado"
              >
                <option value="all">Todos</option>
                <option value="board">En tablero</option>
                <option value="archived">Archivados</option>
              </select>
            ) : null}
            <StatusPill tone="info">Total · {formatRd(totalCost)}</StatusPill>
          </div>

          {view === "board" ? (
            <div className="grid gap-4 xl:grid-cols-[1.35fr_0.8fr]">
              <div className="grid gap-3 md:grid-cols-3">
                {STATUS_COLUMNS.map((col) => {
                  const cards = boardItems
                    .filter((i) => i.status === col.id)
                    .sort((a, b) => a.boardOrder - b.boardOrder);
                  return (
                    <section
                      key={col.id}
                      className={`rounded-2xl border border-[var(--line)] p-3 shadow-soft ${
                        col.id === "todo"
                          ? "bg-[#fffaf2]"
                          : col.id === "in_progress"
                            ? "bg-[#f3f9fc]"
                            : "bg-[#f2faf6]"
                      }`}
                      style={{
                        borderTopWidth: 4,
                        borderTopColor:
                          col.id === "todo"
                            ? "#9a5b12"
                            : col.id === "in_progress"
                              ? "#1d5f8a"
                              : "#1f6b45",
                      }}
                      onDragOver={(e) => e.preventDefault()}
                      onDrop={() => {
                        if (dragId) {
                          void moveCard(dragId, col.id).catch((err: Error) => {
                            toast.error(err.message);
                            setBusy(false);
                            void load();
                          });
                          setDragId(null);
                        }
                      }}
                    >
                      <div className="mb-3 flex items-center justify-between">
                        <h2 className="text-xs font-extrabold uppercase tracking-wide">
                          {col.label}
                        </h2>
                        <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold">
                          {cards.length}
                        </span>
                      </div>
                      {cards.map((card) => (
                        <article
                          key={card.id}
                          draggable={canCreate}
                          onDragStart={() => setDragId(card.id)}
                          onClick={() => setSelectedId(card.id)}
                          className={`mb-2 cursor-pointer rounded-xl border bg-white p-3 shadow-sm ${
                            selectedId === card.id
                              ? "border-[var(--gold-500)] ring-2 ring-[var(--gold-500)]/30"
                              : "border-[var(--line)]"
                          }`}
                        >
                          <span className="mb-1 inline-block rounded-full bg-[var(--gold-100)] px-2 py-0.5 text-[0.65rem] font-extrabold uppercase text-[#7a5b16]">
                            {categoryLabel(card.category)}
                          </span>
                          <h3 className="text-sm font-bold">{card.title}</h3>
                          {card.description ? (
                            <p className="mt-1 text-xs text-[var(--muted)]">
                              {card.description}
                            </p>
                          ) : null}
                          <div className="mt-2 flex justify-between text-[0.7rem] font-semibold text-[var(--muted)]">
                            <span>{scopeLabel(card)}</span>
                            <span>
                              {card.cost > 0
                                ? formatRd(card.cost)
                                : card.performedOn}
                            </span>
                          </div>
                        </article>
                      ))}
                      {cards.length === 0 ? (
                        <p className="px-1 py-6 text-center text-xs text-[var(--muted)]">
                          Sin tarjetas
                        </p>
                      ) : null}
                    </section>
                  );
                })}
              </div>

              <aside className="overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--surface)] shadow-soft">
                {selected && selected.status !== "archived" ? (
                  <>
                    <div
                      className="px-4 py-4 text-[var(--cream-100)]"
                      style={{
                        background:
                          "linear-gradient(135deg, rgba(201,168,76,.22), transparent 42%), linear-gradient(180deg, #0a3428, #145239)",
                      }}
                    >
                      <span className="mb-2 inline-block rounded-full bg-[#e8f3fa] px-2 py-0.5 text-[0.68rem] font-extrabold uppercase text-[#1d5f8a]">
                        {statusLabel(selected.status)}
                      </span>
                      <h2 className="font-brand text-2xl font-semibold leading-tight">
                        {selected.title}
                      </h2>
                      <p className="mt-1 text-sm text-white/80">
                        {categoryLabel(selected.category)} ·{" "}
                        {scopeLabel(selected)}
                      </p>
                    </div>
                    <div className="space-y-3 p-4">
                      <div>
                        <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                          Inversión
                        </div>
                        <div className="mt-1 font-semibold">
                          {formatRd(selected.cost)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                          Descripción
                        </div>
                        <div className="mt-1 text-sm">
                          {selected.description || "—"}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        {STATUS_COLUMNS.filter(
                          (c) => c.id !== selected.status,
                        ).map((c) => (
                          <BtnGhost
                            key={c.id}
                            type="button"
                            className="text-xs"
                            disabled={!canCreate || busy}
                            onClick={() => {
                              void moveCard(selected.id, c.id).catch(
                                (err: Error) => {
                                  toast.error(err.message);
                                  setBusy(false);
                                },
                              );
                            }}
                          >
                            Mover a {c.label}
                          </BtnGhost>
                        ))}
                        {canCreate ? (
                          <BtnGhost
                            type="button"
                            className="text-xs"
                            disabled={busy}
                            onClick={() => {
                              void moveCard(selected.id, "archived").catch(
                                (err: Error) => {
                                  toast.error(err.message);
                                  setBusy(false);
                                },
                              );
                            }}
                          >
                            Archivar
                          </BtnGhost>
                        ) : null}
                        {canDelete ? (
                          <BtnGhost
                            type="button"
                            className="text-xs text-red-700"
                            disabled={busy}
                            onClick={() => {
                              void remove(selected.id).catch((err: Error) => {
                                toast.error(err.message);
                                setBusy(false);
                              });
                            }}
                          >
                            Borrar
                          </BtnGhost>
                        ) : null}
                      </div>

                      <div className="border-t border-[var(--line)] pt-3">
                        <h3 className="mb-2 font-brand text-lg font-semibold">
                          Historial del incidente
                        </h3>
                        {historyBusy ? (
                          <p className="text-xs text-[var(--muted)]">
                            Cargando…
                          </p>
                        ) : history.length === 0 ? (
                          <p className="text-xs text-[var(--muted)]">
                            Aún no hay eventos registrados.
                          </p>
                        ) : (
                          <ul className="space-y-3">
                            {history.map((ev) => (
                              <li key={ev.id} className="flex gap-2">
                                <span className="mt-1 h-2.5 w-2.5 shrink-0 rounded-full bg-[var(--green-700)]" />
                                <div className="min-w-0">
                                  <p className="text-sm font-semibold">
                                    {ev.summary}
                                  </p>
                                  <p className="text-[0.7rem] text-[var(--muted)]">
                                    {new Date(ev.createdAt).toLocaleString(
                                      "es-DO",
                                    )}
                                    {ev.actorUsername
                                      ? ` · ${ev.actorUsername}`
                                      : ""}
                                  </p>
                                </div>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    </div>
                  </>
                ) : (
                  <div className="flex h-full min-h-[280px] items-center justify-center p-6 text-center text-sm text-[var(--muted)]">
                    Selecciona un incidente del tablero para ver detalle e
                    historial.
                  </div>
                )}
              </aside>
            </div>
          ) : (
            <Panel>
              <PanelHead
                title="Historial de inversión en mantenimiento"
                meta={
                  <StatusPill tone="info">
                    Inversión filtrada · {formatRd(totalCost)}
                  </StatusPill>
                }
                actions={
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
                }
              />
              <PanelBody className="!py-3">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-sm">
                    <thead className="text-left text-xs uppercase tracking-wide text-[var(--muted)]">
                      <tr>
                        <th className="whitespace-nowrap px-3 py-2">Fecha</th>
                        <th className="min-w-[16rem] px-3 py-2">Concepto</th>
                        <th className="whitespace-nowrap px-3 py-2">Estado</th>
                        <th className="min-w-[9rem] px-3 py-2">Ubicación</th>
                        <th className="whitespace-nowrap px-3 py-2">Periodo</th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">
                          Inversión
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-right">
                          Acciones
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {registroItems.map((r) => (
                        <tr key={r.id}>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top tabular-nums">
                            {r.performedOn}
                          </td>
                          <td className="max-w-[22rem] border-t border-[var(--line)] px-3 py-3 align-top">
                            <strong className="block leading-snug">
                              {r.title}
                            </strong>
                            {r.description ? (
                              <p className="mt-0.5 text-xs leading-snug text-[var(--muted)]">
                                {r.description}
                              </p>
                            ) : null}
                            <p className="mt-1 text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--muted)]">
                              {categoryLabel(r.category)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top">
                            <span className="inline-block rounded-full bg-black/[0.04] px-2 py-0.5 text-xs font-semibold">
                              {statusLabel(r.status)}
                            </span>
                          </td>
                          <td className="border-t border-[var(--line)] px-3 py-3 align-top leading-snug">
                            {scopeLabel(r)}
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top">
                            {periodLabel(r)}
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top text-right font-semibold tabular-nums">
                            {formatRd(r.cost)}
                          </td>
                          <td className="border-t border-[var(--line)] px-3 py-3 align-top">
                            <div className="flex flex-nowrap justify-end gap-1.5">
                              {r.status === "archived" && canCreate ? (
                                <button
                                  type="button"
                                  className="whitespace-nowrap rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                  disabled={busy}
                                  onClick={() => {
                                    void moveCard(r.id, "todo").catch(
                                      (err: Error) => {
                                        toast.error(err.message);
                                        setBusy(false);
                                      },
                                    );
                                  }}
                                >
                                  Al tablero
                                </button>
                              ) : null}
                              {r.status !== "archived" && canCreate ? (
                                <>
                                  <button
                                    type="button"
                                    className="whitespace-nowrap rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                    disabled={busy}
                                    onClick={() => {
                                      setSelectedId(r.id);
                                      setView("board");
                                    }}
                                  >
                                    Tablero
                                  </button>
                                  <button
                                    type="button"
                                    className="whitespace-nowrap rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold"
                                    disabled={busy}
                                    onClick={() => {
                                      void moveCard(r.id, "archived").catch(
                                        (err: Error) => {
                                          toast.error(err.message);
                                          setBusy(false);
                                        },
                                      );
                                    }}
                                  >
                                    Archivar
                                  </button>
                                </>
                              ) : null}
                              {canDelete ? (
                                <button
                                  type="button"
                                  className="whitespace-nowrap rounded-lg border border-[var(--line)] px-2.5 py-1 text-xs font-bold text-red-700"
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
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      ))}
                      {registroItems.length === 0 ? (
                        <tr>
                          <td
                            colSpan={7}
                            className="px-3 py-5 text-center text-[var(--muted)]"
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
          )}
        </>
      )}
    </div>
  );
}
