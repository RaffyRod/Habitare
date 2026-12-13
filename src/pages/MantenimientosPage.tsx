import { useCallback, useEffect, useMemo, useState } from "react";
import { LegalExpensesPanel } from "../components/LegalExpensesPanel";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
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
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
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
import { BOARD_COL_PAGE_SIZE, paginateItems } from "../lib/tablePagination";
import type { TenantDto } from "../types/tenant";

type Scope = "apartment" | "area" | "tenant" | "infrastructure";
type PeriodKind = "week" | "month" | "year";
type ViewMode = "registro" | "board";
type InversionTab = "maint" | "legal";

type UnitDto = {
  id: string;
  section: string;
  apartment: string;
  isActive: boolean;
};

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
  createdByUserId?: string | null;
  createdByUsername?: string | null;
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

function scopeLabel(
  r: MaintenanceDto,
  translate: (
    key: import("../i18n/messages").MessageKey,
    vars?: Record<string, string | number>,
  ) => string,
): string {
  if (r.scope === "area")
    return r.areaName ?? translate("pages.investment.scopeArea");
  if (r.scope === "infrastructure") {
    return r.areaName ?? translate("pages.investment.scopeInfra");
  }
  if (r.scope === "tenant")
    return translate("pages.investment.locationLabel", {
      apartment: r.apartment ?? "—",
    });
  return translate("pages.investment.aptLabel", {
    apartment: r.apartment ?? "—",
  });
}

/** Short Jira-style key from maintenance id. */
function maintenanceKey(id: string): string {
  return `MNT-${id.replace(/-/g, "").slice(-4).toUpperCase()}`;
}

/** Initials for board avatar. */
function usernameInitials(name: string | null | undefined): string {
  const raw = (name ?? "").trim();
  if (!raw) return "?";
  const parts = raw.split(/[\s._-]+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0]![0] ?? ""}${parts[1]![0] ?? ""}`.toUpperCase();
  }
  return raw.slice(0, 2).toUpperCase();
}

function categoryTagClass(category: MaintenanceCategory): string {
  if (category === "plomeria" || category === "pintura") {
    return "maint-board-card__tag--gold";
  }
  if (category === "electricidad" || category === "seguridad") {
    return "maint-board-card__tag--blue";
  }
  if (category === "limpieza" || category === "general") {
    return "maint-board-card__tag--green";
  }
  return "";
}

function emptyForm(now: Date) {
  return {
    title: "",
    description: "",
    cost: "0",
    scope: "apartment" as Scope,
    section: "",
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
  const { t } = useLocale();
  const toast = useToast();
  const canDelete = userHas(user, "maintenance.delete");
  const canCreate = userHas(user, "maintenance.create");
  const now = new Date();

  /** Returns the localized name for month number 1–12. */
  const monthName = (m: number) => t(`common.month.${m}` as MessageKey);

  function periodLabel(r: MaintenanceDto): string {
    if (r.periodKind === "year") return String(r.periodYear);
    if (r.periodKind === "month") {
      const m = r.periodMonth ? monthName(r.periodMonth) : "—";
      return `${m} ${r.periodYear}`;
    }
    return `${t("pages.investment.periodWeek")} ${r.periodWeek ?? "—"} · ${monthName(r.periodMonth ?? 1)} ${r.periodYear}`;
  }

  const [inversionTab, setInversionTab] = useState<InversionTab>("maint");
  const [legalComposerSignal, setLegalComposerSignal] = useState(0);
  const [view, setView] = useState<ViewMode>("registro");
  const [items, setItems] = useState<MaintenanceDto[]>([]);
  const [legalCount, setLegalCount] = useState(0);
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [units, setUnits] = useState<UnitDto[]>([]);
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
  const [registroPage, setRegistroPage] = useState(1);
  const [boardPages, setBoardPages] = useState<
    Record<"todo" | "in_progress" | "done", number>
  >({
    todo: 1,
    in_progress: 1,
    done: 1,
  });

  const [filterYear, setFilterYear] = useState(now.getFullYear());
  const [filterKind, setFilterKind] = useState<PeriodKind | "">("");
  const [form, setForm] = useState(() => emptyForm(now));

  const load = useCallback(async () => {
    if (!token) return;
    const params = new URLSearchParams();
    params.set("periodYear", String(filterYear));
    if (filterKind) params.set("periodKind", filterKind);
    const [maint, ten, legal, unitList] = await Promise.all([
      apiRequest<{ items: MaintenanceDto[] }>(
        `/api/maintenance?${params.toString()}`,
        { token },
      ),
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
      apiRequest<{ items: { id: string }[] }>("/api/legal-expenses", {
        token,
      }),
      apiRequest<{ items: UnitDto[] }>("/api/units", { token }).catch(() => ({
        items: [] as UnitDto[],
      })),
    ]);
    setItems(
      maint.items.map((r) => ({
        ...r,
        status: r.status ?? "todo",
        category: r.category ?? "general",
        boardOrder: r.boardOrder ?? 0,
        createdByUsername: r.createdByUsername ?? null,
      })),
    );
    setTenants(ten.items);
    setUnits(unitList.items);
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

  const unitSections = useMemo(() => {
    const fromUnits = units
      .filter((u) => u.isActive)
      .map((u) => u.section.trim())
      .filter(Boolean);
    const fromTenants = tenants
      .filter((row) => row.isActive)
      .map((row) => row.section.trim())
      .filter(Boolean);
    return [...new Set([...fromUnits, ...fromTenants])].sort((a, b) =>
      a.localeCompare(b, "es"),
    );
  }, [units, tenants]);

  const apartmentsInSection = useMemo(() => {
    const section = form.section.trim();
    const fromUnits = units
      .filter((u) => u.isActive && u.section.trim() === section)
      .map((u) => u.apartment.trim())
      .filter(Boolean);
    const fromTenants = tenants
      .filter((row) => row.isActive && row.section.trim() === section)
      .map((row) => row.apartment.trim())
      .filter(Boolean);
    return [...new Set([...fromUnits, ...fromTenants])].sort((a, b) =>
      a.localeCompare(b, "es", { numeric: true }),
    );
  }, [units, tenants, form.section]);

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

  useEffect(() => {
    setRegistroPage(1);
    setBoardPages({ todo: 1, in_progress: 1, done: 1 });
  }, [listFilter, categoryFilter, filterYear, filterKind]);

  const { slice: pagedRegistro, safePage: registroSafePage } = useMemo(
    () => paginateItems(registroItems, registroPage),
    [registroItems, registroPage],
  );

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
      toast.success(t("pages.investment.toastArchivedNew"));
      setView("registro");
    } else {
      toast.success(t("pages.investment.toastSentBoard"));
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
        ? t("pages.investment.toastArchivedLater")
        : t("pages.investment.moveTo", { label: statusLabel(status) }),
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
    toast.success(t("pages.investment.toastDeleted"));
    if (selectedId === id) setSelectedId(null);
    await load();
    setBusy(false);
  }

  return (
    <div>
      <PageHeader
        title={t("pages.investment.title")}
        description={t("pages.investment.description")}
        actions={
          <div className="flex flex-wrap items-center gap-2">
            {inversionTab === "maint" ? (
              <div className="inline-flex rounded-xl border border-[var(--line)] p-1">
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    view === "registro"
                      ? "bg-[var(--green-800)] text-white"
                      : "text-[var(--ink)]/70 dark:text-[#c5d4cc]"
                  }`}
                  onClick={() => {
                    setView("registro");
                    setShowForm(true);
                  }}
                >
                  {t("pages.investment.viewRegister")}
                </button>
                <button
                  type="button"
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold ${
                    view === "board"
                      ? "bg-[var(--green-800)] text-white"
                      : "text-[var(--ink)]/70 dark:text-[#c5d4cc]"
                  }`}
                  onClick={() => setView("board")}
                >
                  {t("pages.investment.viewBoard")}
                </button>
              </div>
            ) : null}
            {inversionTab === "legal" && canCreate ? (
              <BtnPrimary
                type="button"
                onClick={() => setLegalComposerSignal((n) => n + 1)}
              >
                {t("pages.investment.newLegal")}
              </BtnPrimary>
            ) : null}
            {inversionTab === "maint" && canCreate && view === "registro" ? (
              <BtnPrimary type="button" onClick={() => setShowForm((v) => !v)}>
                {showForm
                  ? t("pages.investment.showForm")
                  : t("pages.investment.registerExpense")}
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
                {t("pages.investment.newRegister")}
              </BtnPrimary>
            ) : null}
          </div>
        }
      />

      <section className="mb-4 rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3.5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="m-0 text-[0.72rem] font-extrabold tracking-wider text-[var(--gold-600)] uppercase">
              {t("pages.investment.viewMain")}
            </p>
            <h2 className="font-brand m-0 mt-1 text-[1.35rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {t("pages.investment.managePrompt")}
            </h2>
          </div>
          <div
            className="inline-flex h-[52px] items-stretch gap-1 rounded-2xl border border-[var(--line)] p-1"
            style={{
              background: "color-mix(in srgb, var(--muted) 10%, transparent)",
            }}
            role="tablist"
            aria-label={t("pages.investment.ariaTabType")}
          >
            {(
              [
                ["maint", t("pages.investment.tabMaint"), items.length],
                ["legal", t("pages.investment.tabLegal"), legalCount],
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
                      : "text-[var(--ink)]/75 hover:text-[var(--ink)] dark:text-[#c5d4cc]"
                  }`}
                  onClick={() => setInversionTab(tab)}
                >
                  {label}
                  <span
                    className={`rounded-full px-2 py-0.5 text-[0.7rem] font-extrabold tabular-nums ${
                      on
                        ? "bg-black/5 dark:bg-black/25 dark:text-[var(--gold-100)]"
                        : "bg-black/5 text-[var(--ink)] dark:bg-white/12 dark:text-[#e8f2ec]"
                    }`}
                  >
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
              <PanelHead title={t("pages.investment.panelFormTitle")} />
              <PanelBody>
                <p className="mb-4 text-sm text-[var(--muted)]">
                  {t("pages.investment.formHint")}
                </p>
                <form
                  className="grid gap-4"
                  onSubmit={(e) => {
                    e.preventDefault();
                  }}
                >
                  <FormSection title={t("pages.investment.sectionDetail")}>
                    <div className="grid gap-3 sm:grid-cols-2">
                      <Field
                        label={t("pages.investment.fieldTitle")}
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
                          placeholder={t("pages.investment.titlePlaceholder")}
                          required
                        />
                      </Field>
                      <Field
                        label={t("pages.investment.fieldDesc")}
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
                          placeholder={t("pages.investment.descPlaceholder")}
                        />
                      </Field>
                      <Field
                        label={t("pages.investment.fieldCategory")}
                        htmlFor="m-cat"
                      >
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
                      <Field
                        label={t("pages.investment.fieldCost")}
                        htmlFor="m-cost"
                      >
                        <MoneyInput
                          id="m-cost"
                          value={form.cost}
                          onChange={(v) => setForm((p) => ({ ...p, cost: v }))}
                        />
                      </Field>
                      <Field
                        label={t("pages.investment.fieldPerformedOn")}
                        htmlFor="m-date"
                      >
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

                  <FormSection title={t("pages.investment.sectionWhere")}>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <Field
                        label={t("pages.investment.fieldLocation")}
                        htmlFor="m-scope"
                      >
                        <select
                          id="m-scope"
                          className={selectClassName()}
                          value={form.scope}
                          onChange={(e) => {
                            const scope = e.target.value as Scope;
                            setForm((p) => ({
                              ...p,
                              scope,
                              section:
                                scope === "apartment"
                                  ? p.section || unitSections[0] || ""
                                  : p.section,
                              apartment:
                                scope === "apartment" ? p.apartment : "",
                            }));
                          }}
                        >
                          <option value="apartment">
                            {t("pages.investment.scopeApart")}
                          </option>
                          <option value="area">
                            {t("pages.investment.scopeArea")}
                          </option>
                          <option value="infrastructure">
                            {t("pages.investment.scopeInfra")}
                          </option>
                          <option value="tenant">
                            {t("pages.investment.scopeTenant")}
                          </option>
                        </select>
                      </Field>
                      {form.scope === "apartment" ? (
                        <>
                          <Field
                            label={t("pages.investment.fieldSection")}
                            htmlFor="m-sec"
                          >
                            <select
                              id="m-sec"
                              className={selectClassName()}
                              value={form.section}
                              onChange={(e) => {
                                const nextSection = e.target.value;
                                setForm((p) => ({
                                  ...p,
                                  section: nextSection,
                                  apartment: "",
                                }));
                              }}
                              required
                            >
                              <option value="">
                                {t("pages.investment.selectPlaceholder")}
                              </option>
                              {unitSections.map((sec) => (
                                <option key={sec} value={sec}>
                                  {sec}
                                </option>
                              ))}
                            </select>
                          </Field>
                          <Field
                            label={t("pages.tenants.fieldApartment")}
                            htmlFor="m-apt"
                          >
                            <select
                              id="m-apt"
                              className={selectClassName()}
                              value={form.apartment}
                              onChange={(e) =>
                                setForm((p) => ({
                                  ...p,
                                  apartment: e.target.value,
                                }))
                              }
                              required
                              disabled={!form.section}
                            >
                              <option value="">
                                {t("pages.investment.selectPlaceholder")}
                              </option>
                              {apartmentsInSection.map((apt) => (
                                <option key={apt} value={apt}>
                                  {apt}
                                </option>
                              ))}
                            </select>
                          </Field>
                        </>
                      ) : null}
                      {form.scope === "area" ||
                      form.scope === "infrastructure" ? (
                        <Field
                          label={
                            form.scope === "area"
                              ? t("pages.investment.fieldAreaName")
                              : t("pages.investment.fieldInfraName")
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
                                ? t("pages.investment.areaPlaceholder")
                                : t("pages.investment.infraPlaceholder")
                            }
                            required
                          />
                        </Field>
                      ) : null}
                      {form.scope === "tenant" ? (
                        <Field
                          label={t("pages.investment.fieldUnitRef")}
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
                            <option value="">
                              {t("pages.investment.selectPlaceholder")}
                            </option>
                            {tenants.map((t) => (
                              <option key={t.id} value={t.id}>
                                {t.apartment} · {t.fullName}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ) : null}
                    </div>
                    <p className="text-sm font-medium text-[var(--ink)]">
                      {t("pages.investment.locationNote")}
                    </p>
                  </FormSection>

                  <FormSection title={t("pages.investment.sectionPeriod")}>
                    <div className="grid gap-3 sm:grid-cols-4">
                      <Field
                        label={t("pages.investment.fieldPeriodType")}
                        htmlFor="m-pk"
                      >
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
                          <option value="month">
                            {t("pages.investment.periodMonth")}
                          </option>
                          <option value="week">
                            {t("pages.investment.periodWeek")}
                          </option>
                          <option value="year">
                            {t("pages.investment.periodYear")}
                          </option>
                        </select>
                      </Field>
                      <Field
                        label={t("pages.investment.fieldYear")}
                        htmlFor="m-year"
                      >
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
                        <Field
                          label={t("pages.investment.periodMonth")}
                          htmlFor="m-month"
                        >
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
                            {Array.from({ length: 12 }, (_, i) => (
                              <option key={i + 1} value={i + 1}>
                                {monthName(i + 1)}
                              </option>
                            ))}
                          </select>
                        </Field>
                      ) : null}
                      {form.periodKind === "week" ? (
                        <Field
                          label={t("pages.investment.fieldWeek")}
                          htmlFor="m-week"
                        >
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
                      {t("pages.investment.sendBoard")}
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
                      {t("pages.investment.archiveLater")}
                    </BtnGhost>
                    <BtnGhost
                      type="button"
                      onClick={() => {
                        resetForm();
                        setShowForm(false);
                      }}
                    >
                      {t("common.cancel")}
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
              aria-label={t("pages.investment.ariaFilterYear")}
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
              aria-label={t("pages.investment.ariaFilterCategory")}
            >
              <option value="">{t("pages.investment.allCategories")}</option>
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
                aria-label={t("pages.investment.filterStatus")}
              >
                <option value="all">{t("pages.investment.filterAll")}</option>
                <option value="board">
                  {t("pages.investment.filterBoard")}
                </option>
                <option value="archived">
                  {t("pages.investment.filterArchived")}
                </option>
              </select>
            ) : null}
            <StatusPill tone="info">Total · {formatRd(totalCost)}</StatusPill>
          </div>

          {view === "board" ? (
            <div className="grid gap-4 xl:grid-cols-[1.35fr_0.8fr]">
              <div
                className="maint-board grid gap-3 md:grid-cols-3"
                data-testid="maint-board"
              >
                {STATUS_COLUMNS.map((col) => {
                  const cards = boardItems
                    .filter((i) => i.status === col.id)
                    .sort((a, b) => a.boardOrder - b.boardOrder);
                  const page = boardPages[col.id] ?? 1;
                  const {
                    slice: pagedCards,
                    safePage,
                    totalPages,
                    from,
                    to,
                  } = paginateItems(cards, page, BOARD_COL_PAGE_SIZE);
                  return (
                    <section
                      key={col.id}
                      className={`maint-board-col maint-board-col--${col.id}`}
                      data-testid={`board-col-${col.id}`}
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
                      <div className="maint-board-col__head">
                        <h2 className="maint-board-col__title">{col.label}</h2>
                        <span
                          className="maint-board-col__count"
                          data-testid={`board-col-${col.id}-count`}
                        >
                          {cards.length}
                        </span>
                      </div>
                      <div className="maint-board-col__cards">
                        {pagedCards.map((card) => (
                          <article
                            key={card.id}
                            draggable={canCreate}
                            onDragStart={() => setDragId(card.id)}
                            onClick={() => setSelectedId(card.id)}
                            className={`maint-board-card${
                              selectedId === card.id ? " is-selected" : ""
                            }`}
                            data-testid={`board-card-${card.id}`}
                          >
                            <div className="maint-board-card__key">
                              <span className="maint-board-card__key-dot" />
                              {maintenanceKey(card.id)}
                            </div>
                            <h3 className="maint-board-card__title">
                              {card.title}
                            </h3>
                            {card.description ? (
                              <p className="maint-board-card__desc">
                                {card.description}
                              </p>
                            ) : null}
                            <div className="maint-board-card__foot">
                              <div className="maint-board-card__labels">
                                <span
                                  className={`maint-board-card__tag ${categoryTagClass(card.category)}`}
                                >
                                  {categoryLabel(card.category)}
                                </span>
                                <span className="maint-board-card__meta">
                                  {scopeLabel(card, t)}
                                  {" · "}
                                  {card.cost > 0
                                    ? formatRd(card.cost)
                                    : card.performedOn}
                                </span>
                              </div>
                              <span
                                className="maint-board-card__avatar"
                                title={
                                  card.createdByUsername?.trim() ||
                                  t("pages.investment.hintUnknownUser")
                                }
                              >
                                {usernameInitials(card.createdByUsername)}
                              </span>
                            </div>
                            <div
                              className="maint-board-card__hint"
                              role="tooltip"
                              data-testid={`board-card-hint-${card.id}`}
                            >
                              <p className="maint-board-card__hint-title">
                                {card.title}
                              </p>
                              {card.description ? (
                                <p className="maint-board-card__hint-body">
                                  {card.description}
                                </p>
                              ) : null}
                              <div className="maint-board-card__hint-meta">
                                <div className="maint-board-card__hint-row">
                                  <span className="maint-board-card__hint-label">
                                    {t("pages.investment.hintLocation")}
                                  </span>
                                  <span className="maint-board-card__hint-value">
                                    {scopeLabel(card, t)}
                                  </span>
                                </div>
                                <div className="maint-board-card__hint-row">
                                  <span className="maint-board-card__hint-label">
                                    {t("pages.investment.hintCost")}
                                  </span>
                                  <span className="maint-board-card__hint-value">
                                    {formatRd(card.cost)}
                                  </span>
                                </div>
                                <div className="maint-board-card__hint-row">
                                  <span className="maint-board-card__hint-label">
                                    {t("pages.history.colStatus")}
                                  </span>
                                  <span className="maint-board-card__hint-value">
                                    {categoryLabel(card.category)} ·{" "}
                                    {statusLabel(card.status)}
                                  </span>
                                </div>
                                <div className="maint-board-card__hint-row">
                                  <span className="maint-board-card__hint-label">
                                    {t("pages.investment.hintCreatedBy")}
                                  </span>
                                  <span className="maint-board-card__hint-value">
                                    {card.createdByUsername?.trim() ||
                                      t("pages.investment.hintUnknownUser")}
                                  </span>
                                </div>
                                <div className="maint-board-card__hint-row">
                                  <span className="maint-board-card__hint-label">
                                    {t("pages.investment.hintCreatedAt")}
                                  </span>
                                  <span className="maint-board-card__hint-value">
                                    {new Date(card.createdAt).toLocaleString(
                                      "es-DO",
                                      {
                                        day: "numeric",
                                        month: "short",
                                        year: "numeric",
                                        hour: "2-digit",
                                        minute: "2-digit",
                                      },
                                    )}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </article>
                        ))}
                        {cards.length === 0 ? (
                          <p className="px-1 py-6 text-center text-xs text-[var(--muted)] dark:text-[#b4c4bb]">
                            {t("pages.investment.noCards")}
                          </p>
                        ) : null}
                      </div>
                      {cards.length > BOARD_COL_PAGE_SIZE ? (
                        <div
                          className="maint-board-pager"
                          data-testid={`board-col-${col.id}-pagination`}
                        >
                          <p className="maint-board-pager__range">
                            {t("common.tableResultsRange", {
                              from,
                              to,
                              total: cards.length,
                            })}
                          </p>
                          <div className="maint-board-pager__nav">
                            <button
                              type="button"
                              className="maint-board-pager__btn"
                              disabled={safePage <= 1}
                              aria-label={t("common.tablePrev")}
                              data-testid={`board-col-${col.id}-prev`}
                              onClick={() =>
                                setBoardPages((prev) => ({
                                  ...prev,
                                  [col.id]: Math.max(1, safePage - 1),
                                }))
                              }
                            >
                              ‹
                            </button>
                            <span
                              className="maint-board-pager__page"
                              data-testid={`board-col-${col.id}-page`}
                            >
                              {safePage}/{totalPages}
                            </span>
                            <button
                              type="button"
                              className="maint-board-pager__btn"
                              disabled={safePage >= totalPages}
                              aria-label={t("common.tableNext")}
                              data-testid={`board-col-${col.id}-next`}
                              onClick={() =>
                                setBoardPages((prev) => ({
                                  ...prev,
                                  [col.id]: Math.min(totalPages, safePage + 1),
                                }))
                              }
                            >
                              ›
                            </button>
                          </div>
                        </div>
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
                      <span className="tone-pill mb-2 bg-[#0284c7] text-[0.68rem] uppercase">
                        {statusLabel(selected.status)}
                      </span>
                      <h2 className="font-brand text-2xl font-semibold leading-tight">
                        {selected.title}
                      </h2>
                      <p className="mt-1 text-sm text-white/80">
                        {categoryLabel(selected.category)} ·{" "}
                        {scopeLabel(selected, t)}
                      </p>
                    </div>
                    <div className="space-y-3 p-4">
                      <div>
                        <div className="font-brand text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                          {t("pages.investment.boardDetailLabel")}
                        </div>
                        <div className="mt-1 font-semibold">
                          {formatRd(selected.cost)}
                        </div>
                      </div>
                      <div>
                        <div className="font-brand text-[0.7rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                          {t("pages.investment.boardDescLabel")}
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
                            {t("pages.investment.moveTo", { label: c.label })}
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
                            {t("pages.investment.archive")}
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
                            {t("pages.investment.delete")}
                          </BtnGhost>
                        ) : null}
                      </div>

                      <div className="border-t border-[var(--line)] pt-3">
                        <h3 className="mb-2 font-brand text-lg font-semibold">
                          {t("pages.investment.incidentHistory")}
                        </h3>
                        {historyBusy ? (
                          <p className="text-xs text-[var(--muted)]">
                            {t("pages.investment.loadingHistory")}
                          </p>
                        ) : history.length === 0 ? (
                          <p className="text-xs text-[var(--muted)]">
                            {t("pages.investment.noHistory")}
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
                    {t("pages.investment.incidentPanel")}
                  </div>
                )}
              </aside>
            </div>
          ) : (
            <Panel>
              <PanelHead
                title={t("pages.investment.panelListTitle")}
                meta={
                  <StatusPill tone="info">
                    {t("pages.investment.colInvestment")} ·{" "}
                    {formatRd(totalCost)}
                  </StatusPill>
                }
                actions={
                  <select
                    className={filterSelectClassName()}
                    value={filterKind}
                    onChange={(e) =>
                      setFilterKind(e.target.value as PeriodKind | "")
                    }
                    aria-label={t("pages.investment.filterPeriodType")}
                  >
                    <option value="">{t("pages.investment.filterAll")}</option>
                    <option value="month">
                      {t("pages.investment.periodMonth")}
                    </option>
                    <option value="week">
                      {t("pages.investment.periodWeek")}
                    </option>
                    <option value="year">
                      {t("pages.investment.periodYear")}
                    </option>
                  </select>
                }
              />
              <PanelBody className="!py-3">
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[1080px] border-separate border-spacing-0 text-sm">
                    <thead className="text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)]">
                      <tr>
                        <th className="whitespace-nowrap px-3 py-2">
                          {t("pages.investment.colDate")}
                        </th>
                        <th className="min-w-[16rem] px-3 py-2">
                          {t("pages.investment.colConcept")}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2">
                          {t("pages.investment.colStatus")}
                        </th>
                        <th className="min-w-[9rem] px-3 py-2">
                          {t("pages.investment.colLocation")}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2">
                          {t("pages.investment.colPeriod")}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-left">
                          {t("pages.investment.colInvestment")}
                        </th>
                        <th className="whitespace-nowrap px-3 py-2 text-left">
                          {t("pages.investment.colActions")}
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedRegistro.map((r) => (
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
                            <p className="mt-1 font-brand text-[0.65rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                              {categoryLabel(r.category)}
                            </p>
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top">
                            <span className="inline-block rounded-full bg-black/[0.04] px-2 py-0.5 text-xs font-semibold">
                              {statusLabel(r.status)}
                            </span>
                          </td>
                          <td className="border-t border-[var(--line)] px-3 py-3 align-top leading-snug">
                            {scopeLabel(r, t)}
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top">
                            {periodLabel(r)}
                          </td>
                          <td className="whitespace-nowrap border-t border-[var(--line)] px-3 py-3 align-top text-left font-semibold tabular-nums">
                            {formatRd(r.cost)}
                          </td>
                          <td className="border-t border-[var(--line)] px-3 py-3 align-top">
                            <div className="flex flex-nowrap justify-start gap-1.5">
                              {r.status === "archived" && canCreate ? (
                                <button
                                  type="button"
                                  className="btn-table btn-table--board whitespace-nowrap"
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
                                  {t("pages.investment.toBoard")}
                                </button>
                              ) : null}
                              {r.status !== "archived" && canCreate ? (
                                <>
                                  <button
                                    type="button"
                                    className="btn-table btn-table--board whitespace-nowrap"
                                    disabled={busy}
                                    onClick={() => {
                                      setSelectedId(r.id);
                                      setView("board");
                                    }}
                                  >
                                    {t("pages.investment.viewBoard")}
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-table btn-table--archive whitespace-nowrap"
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
                                    {t("pages.investment.archive")}
                                  </button>
                                </>
                              ) : null}
                              {canDelete ? (
                                <button
                                  type="button"
                                  className="btn-table btn-table--danger whitespace-nowrap"
                                  disabled={busy}
                                  onClick={() => {
                                    void remove(r.id).catch((err: Error) => {
                                      setError(err.message);
                                      toast.error(err.message);
                                      setBusy(false);
                                    });
                                  }}
                                >
                                  {t("pages.investment.delete")}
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
                            {t("pages.investment.empty")}
                          </td>
                        </tr>
                      ) : null}
                    </tbody>
                  </table>
                </div>
                <TablePagination
                  page={registroSafePage}
                  totalItems={registroItems.length}
                  onPageChange={setRegistroPage}
                  testIdPrefix="investment-registro"
                />
              </PanelBody>
            </Panel>
          )}
        </>
      )}
    </div>
  );
}
