import { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Link, Navigate } from "react-router-dom";
import {
  DashboardPeriodMeta,
  type DashboardPeriod,
} from "../components/DashboardPeriodMeta";
import { GananciasTrendChart } from "../components/GananciasTrendChart";
import {
  BtnGhost,
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  SearchField,
  filterSelectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { userHas } from "../lib/auth";
import { getDefaultBillingPeriod } from "../lib/billingPeriod";
import { pickBestApt, pickWorstApt } from "../lib/gananciasRank";
import { formatRd } from "../lib/money";
import { TABLE_PAGE_SIZE } from "../lib/tablePagination";

type AptSortKey = "apt" | "income" | "legal" | "maint" | "gain" | "faltante";
type SortDir = "asc" | "desc";

const APT_PAGE_SIZE = TABLE_PAGE_SIZE;

type StructureMoney = {
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

type AptRow = {
  key: string;
  section: string;
  apartment: string;
  tenantName: string;
  tenantId?: string | null;
  isActive?: boolean;
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

/** Hero totals scoped to the apartment filter (areas/salaries omitted when filtered). */
function structureFromScope(
  rows: AptRow[],
  areasWhenUnfiltered: number,
  salariesWhenUnfiltered: number,
  filterActive: boolean,
): StructureMoney {
  const income = rows.reduce((sum, row) => sum + row.income, 0);
  const maintApts = rows.reduce((sum, row) => sum + row.maint, 0);
  const legal = rows.reduce((sum, row) => sum + row.legal, 0);
  const maintAreas = filterActive ? 0 : areasWhenUnfiltered;
  const salaries = filterActive ? 0 : salariesWhenUnfiltered;
  const egresos = maintApts + maintAreas + legal + salaries;
  const net = income - egresos;
  return {
    income,
    maintApts,
    maintAreas,
    legal,
    salaries,
    egresos,
    net,
    gain: Math.max(0, net),
    faltante: Math.max(0, -net),
  };
}

type MonthPoint = {
  month: number;
  income: number;
  egresos: number;
  gain: number;
  faltante: number;
};

type GananciasReport = {
  year: number;
  month: number | null;
  mode: "month" | "year";
  formulaLead: string;
  formula: string;
  structure: StructureMoney;
  /** SSOT pending rent (active apt shortfalls). */
  rentPending?: number;
  apartments: AptRow[];
  bestApt: AptRow | null;
  worstApt: AptRow | null;
  monthly: MonthPoint[];
};

function moneyClass(n: number): string {
  if (n > 0) return "text-[var(--gain)]";
  if (n < 0) return "text-[var(--loss)]";
  return "text-[var(--muted)]";
}

/**
 * Admin earnings dashboard: structure net vs egresos, per-apartment nets.
 * Totals come from the API (cent-safe); the UI never recomputes net.
 */
export function GananciasPage() {
  const { token, user } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const canView = userHas(user, "pages.ganancias");
  const canGenerateReceipt = userHas(user, "receipts.generate");

  const now = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<"month" | "year">("month");
  const [period, setPeriod] = useState<DashboardPeriod>(() =>
    getDefaultBillingPeriod(now),
  );
  const year = period.year;
  const month = period.month;
  const [availablePeriods, setAvailablePeriods] = useState<DashboardPeriod[]>(
    [],
  );
  const [report, setReport] = useState<GananciasReport | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** null = all apartments visible (Excel default). */
  const [selectedAptKeys, setSelectedAptKeys] = useState<string[] | null>(null);
  const [aptFilterOpen, setAptFilterOpen] = useState(false);
  const [aptFilterQuery, setAptFilterQuery] = useState("");
  const [aptFilterPos, setAptFilterPos] = useState({ top: 0, left: 0 });
  const aptFilterBtnRef = useRef<HTMLButtonElement>(null);
  const aptFilterMenuRef = useRef<HTMLDivElement>(null);
  const [sortKey, setSortKey] = useState<AptSortKey>("apt");
  const [sortDir, setSortDir] = useState<SortDir>("asc");
  const [page, setPage] = useState(1);

  const years = useMemo(() => {
    const fromData = availablePeriods.map((p) => p.year);
    const y = now.getFullYear();
    return [...new Set([y, y - 1, y - 2, ...fromData])].sort((a, b) => b - a);
  }, [now, availablePeriods]);

  useEffect(() => {
    function onBillingModeChanged() {
      setPeriod(getDefaultBillingPeriod(new Date()));
      setPage(1);
    }
    window.addEventListener(
      "habitare:billing-mode-changed",
      onBillingModeChanged,
    );
    return () => {
      window.removeEventListener(
        "habitare:billing-mode-changed",
        onBillingModeChanged,
      );
    };
  }, []);

  useEffect(() => {
    if (!token || !canView) {
      setAvailablePeriods([]);
      return;
    }
    let cancelled = false;
    void apiRequest<{ items: DashboardPeriod[] }>("/api/receipts/periods", {
      token,
    })
      .then((data) => {
        if (!cancelled) setAvailablePeriods(data.items ?? []);
      })
      .catch(() => {
        if (!cancelled) setAvailablePeriods([]);
      });
    return () => {
      cancelled = true;
    };
  }, [token, canView]);

  useEffect(() => {
    if (!token || !canView) return;
    let cancelled = false;
    const params = new URLSearchParams();
    params.set("year", String(year));
    if (mode === "month") params.set("month", String(month));

    void apiRequest<GananciasReport>(`/api/ganancias?${params.toString()}`, {
      token,
    })
      .then((data) => {
        if (cancelled) return;
        setReport(data);
        setError(null);
      })
      .catch((err: Error) => {
        if (cancelled) return;
        setError(err.message);
        toast.error(err.message);
      });

    return () => {
      cancelled = true;
    };
  }, [token, canView, year, month, mode, toast]);

  useEffect(() => {
    setSelectedAptKeys(null);
    setAptFilterOpen(false);
    setAptFilterQuery("");
  }, [year, month, mode, report?.year, report?.month]);

  useEffect(() => {
    setPage(1);
  }, [
    selectedAptKeys,
    sortKey,
    sortDir,
    year,
    month,
    mode,
    report?.apartments.length,
  ]);

  useEffect(() => {
    if (!aptFilterOpen) return;
    const onDoc = (e: MouseEvent) => {
      const target = e.target as Node;
      if (aptFilterBtnRef.current?.contains(target)) return;
      if (aptFilterMenuRef.current?.contains(target)) return;
      setAptFilterOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setAptFilterOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      window.removeEventListener("keydown", onKey);
    };
  }, [aptFilterOpen]);

  function toggleSort(key: AptSortKey) {
    if (sortKey === key) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
      return;
    }
    setSortKey(key);
    setSortDir(key === "apt" ? "asc" : "desc");
  }

  function openAptFilter() {
    const rect = aptFilterBtnRef.current?.getBoundingClientRect();
    if (rect) {
      const menuWidth = 288;
      const left = Math.max(
        12,
        Math.min(rect.left, window.innerWidth - menuWidth - 12),
      );
      const top =
        rect.bottom + 4 + 320 > window.innerHeight
          ? Math.max(12, rect.top - 324)
          : rect.bottom + 4;
      setAptFilterPos({ top, left });
    }
    setAptFilterOpen((open) => !open);
  }

  const activeApartments = useMemo(
    () => (report?.apartments ?? []).filter((row) => row.isActive !== false),
    [report?.apartments],
  );

  const allAptKeys = useMemo(
    () => activeApartments.map((r) => r.key),
    [activeApartments],
  );

  const aptFilterActive =
    selectedAptKeys != null && selectedAptKeys.length !== allAptKeys.length;

  const filterOptions = useMemo(() => {
    const q = aptFilterQuery.trim().toLowerCase();
    const rows = [...activeApartments];
    rows.sort((a, b) =>
      `${a.section}${a.apartment}`.localeCompare(
        `${b.section}${b.apartment}`,
        "es",
      ),
    );
    if (!q) return rows;
    return rows.filter((row) => {
      const unit = `${row.section}${row.apartment}`.toLowerCase();
      return unit.includes(q) || row.tenantName.toLowerCase().includes(q);
    });
  }, [activeApartments, aptFilterQuery]);

  const scopeApts = useMemo(() => {
    const rows = activeApartments;
    if (selectedAptKeys == null) return rows;
    return rows.filter((row) => selectedAptKeys.includes(row.key));
  }, [activeApartments, selectedAptKeys]);

  const rankPool = useMemo(() => {
    const active = scopeApts.filter((row) => row.isActive !== false);
    return active.length > 0 ? active : scopeApts;
  }, [scopeApts]);

  const scopedBestApt = useMemo(() => pickBestApt(rankPool), [rankPool]);
  const scopedWorstApt = useMemo(() => pickWorstApt(rankPool), [rankPool]);

  const filteredApts = useMemo(() => {
    const matched = [...scopeApts];

    const dir = sortDir === "desc" ? -1 : 1;
    matched.sort((a, b) => {
      if (sortKey === "apt") {
        const ua = `${a.section}${a.apartment}`.toLowerCase();
        const ub = `${b.section}${b.apartment}`.toLowerCase();
        if (ua < ub) return -1 * dir;
        if (ua > ub) return 1 * dir;
        const na = a.tenantName.toLowerCase();
        const nb = b.tenantName.toLowerCase();
        if (na < nb) return -1 * dir;
        if (na > nb) return 1 * dir;
        return 0;
      }
      const av = a[sortKey];
      const bv = b[sortKey];
      if (av < bv) return -1 * dir;
      if (av > bv) return 1 * dir;
      return 0;
    });
    return matched;
  }, [scopeApts, sortKey, sortDir]);

  function isAptChecked(key: string): boolean {
    if (selectedAptKeys == null) return true;
    return selectedAptKeys.includes(key);
  }

  function toggleAptKey(key: string) {
    const current =
      selectedAptKeys == null ? [...allAptKeys] : [...selectedAptKeys];
    const next = current.includes(key)
      ? current.filter((k) => k !== key)
      : [...current, key];
    if (next.length === allAptKeys.length) {
      setSelectedAptKeys(null);
      return;
    }
    setSelectedAptKeys(next);
  }

  function toggleSelectAllApts() {
    if (
      selectedAptKeys == null ||
      selectedAptKeys.length === allAptKeys.length
    ) {
      setSelectedAptKeys([]);
      return;
    }
    setSelectedAptKeys(null);
  }

  const totalPages = Math.max(
    1,
    Math.ceil(filteredApts.length / APT_PAGE_SIZE),
  );
  const safePage = Math.min(page, totalPages);
  const pageRows = filteredApts.slice(
    (safePage - 1) * APT_PAGE_SIZE,
    safePage * APT_PAGE_SIZE,
  );
  const from =
    filteredApts.length === 0 ? 0 : (safePage - 1) * APT_PAGE_SIZE + 1;
  const to = Math.min(safePage * APT_PAGE_SIZE, filteredApts.length);

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  const structure = useMemo(() => {
    if (!report) return null;
    if (!aptFilterActive) return report.structure;
    return structureFromScope(
      scopeApts,
      report.structure.maintAreas,
      report.structure.salaries ?? 0,
      true,
    );
  }, [aptFilterActive, report, scopeApts]);

  /**
   * Hero pending rent = API rentPending when unfiltered; otherwise sum of
   * scoped active apt shortfalls (not expense-gap structure.faltante).
   */
  const rentPending = useMemo(() => {
    if (
      !aptFilterActive &&
      report &&
      Number.isFinite(Number(report.rentPending))
    ) {
      return Math.max(0, Number(report.rentPending));
    }
    return scopeApts.reduce((sum, row) => sum + row.faltante, 0);
  }, [aptFilterActive, report, scopeApts]);

  const periodLabel =
    mode === "year"
      ? `${t("common.year")} ${year}`
      : `${t(`common.month.${month}` as MessageKey)} ${year}`;

  const sortColumns: Array<[AptSortKey, MessageKey]> = [
    ["apt", "pages.earnings.colApt"],
    ["income", "pages.earnings.colIncome"],
    ["legal", "pages.earnings.colLegal"],
    ["maint", "pages.earnings.colMaint"],
    ["gain", "pages.earnings.colGain"],
    ["faltante", "pages.earnings.colFaltante"],
  ];

  return (
    <div className="ganancias-page">
      <PageHeader
        title={t("pages.earnings.title")}
        description={t("pages.earnings.description", { period: periodLabel })}
        actions={
          <BtnGhost
            type="button"
            data-testid="ganancias-export-csv"
            onClick={() => {
              if (!structure) {
                toast.info(t("pages.earnings.noRowsToExport"));
                return;
              }
              const money = (n: number) => n.toFixed(2);
              const headerStruct =
                "Alcance,Cobrado,MantAptos,MantAreas,Legales,Salarios,Egresos,Neto,Ganancia,DeficitVsCobrado,AlquilerPendiente";
              const rentPending = activeApartments.reduce(
                (s, r) => s + r.faltante,
                0,
              );
              const scope =
                mode === "year"
                  ? String(year)
                  : `${year}-${String(month).padStart(2, "0")}`;
              const structLine = [
                scope,
                money(structure.income),
                money(structure.maintApts),
                money(structure.maintAreas),
                money(structure.legal),
                money(structure.salaries ?? 0),
                money(structure.egresos),
                money(structure.net),
                money(structure.gain),
                money(structure.faltante),
                money(rentPending),
              ].join(",");
              const headerApt =
                "Seccion,Apto,Inquilino,Activo,Cobrado,Mant,Legales,Egresos,Neto,Ganancia,AlquilerPendiente";
              const aptLines = scopeApts.map((r) =>
                [
                  r.section,
                  r.apartment,
                  `"${r.tenantName.replace(/"/g, '""')}"`,
                  r.isActive === false ? "0" : "1",
                  money(r.income),
                  money(r.maint),
                  money(r.legal),
                  money(r.egresos),
                  money(r.net),
                  money(r.gain),
                  money(r.faltante),
                ].join(","),
              );
              const csv = [
                headerStruct,
                structLine,
                "",
                headerApt,
                ...aptLines,
              ].join("\n");
              const blob = new Blob([csv], {
                type: "text/csv;charset=utf-8",
              });
              const url = URL.createObjectURL(blob);
              const a = document.createElement("a");
              a.href = url;
              a.download = `habitare-contabilidad-${scope}.csv`;
              a.click();
              URL.revokeObjectURL(url);
              toast.success(t("pages.earnings.csvExported"));
            }}
          >
            {t("pages.earnings.exportCsv")}
          </BtnGhost>
        }
      />

      <Panel className="relative z-20 mb-4 overflow-visible">
        <PanelBody className="flex flex-wrap items-end gap-3 overflow-visible">
          <Field label={t("pages.earnings.scope")}>
            <div
              className="inline-flex h-10 items-stretch gap-1 rounded-xl border border-[var(--line)] bg-black/[0.04] p-1 dark:bg-white/[0.06]"
              role="tablist"
              aria-label={t("pages.earnings.scope")}
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "month"}
                className={`rounded-lg px-3 text-sm font-extrabold ${
                  mode === "month"
                    ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                    : "text-[var(--muted)]"
                }`}
                onClick={() => setMode("month")}
              >
                {t("pages.earnings.month")}
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "year"}
                className={`rounded-lg px-3 text-sm font-extrabold ${
                  mode === "year"
                    ? "bg-[var(--surface)] text-[var(--green-800)] shadow-sm dark:bg-[var(--green-700)] dark:text-[var(--gold-100)]"
                    : "text-[var(--muted)]"
                }`}
                onClick={() => setMode("year")}
              >
                {t("pages.earnings.year")}
              </button>
            </div>
          </Field>
          {mode === "month" ? (
            <div
              className="grid min-w-0 flex-1 content-start gap-1.5"
              data-testid="ganancias-period-meta"
            >
              <span className="field-label min-h-[1.4rem]" aria-hidden="true" />
              <DashboardPeriodMeta
                className="!mt-0 h-10 flex-nowrap"
                showInlineToday={false}
                period={period}
                onChange={(next) => {
                  setPeriod(next);
                  setPage(1);
                }}
                availablePeriods={availablePeriods}
              />
            </div>
          ) : (
            <Field label={t("common.year")} htmlFor="ganancias-year">
              <select
                id="ganancias-year"
                className={`${filterSelectClassName()} h-10`}
                value={year}
                onChange={(e) => {
                  setPeriod({ year: Number(e.target.value), month });
                  setPage(1);
                }}
              >
                {years.map((y) => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </Field>
          )}
        </PanelBody>
      </Panel>

      {error ? (
        <p className="mb-4 text-sm font-semibold text-[var(--loss)]">{error}</p>
      ) : null}

      {structure ? (
        <div
          className="mb-4 grid gap-3 lg:grid-cols-3"
          data-testid="ganancias-trio"
          data-income={structure.income.toFixed(2)}
          data-egresos={structure.egresos.toFixed(2)}
          data-gain={structure.gain.toFixed(2)}
          data-faltante={structure.faltante.toFixed(2)}
        >
          <section className="ganancias-hero ganancias-hero--net rounded-2xl p-5 shadow-soft">
            <h2 className="text-base font-extrabold tracking-wide">
              {t("pages.earnings.netGainTitle")}
            </h2>
            <p
              className="ganancias-hero__value font-brand mt-2"
              data-testid="ganancias-gain"
              data-value={structure.gain.toFixed(2)}
            >
              {formatRd(structure.gain)}
            </p>
            <p
              className="ganancias-hero__sub mt-2 text-sm font-bold tabular-nums"
              data-testid="ganancias-income"
              data-value={structure.income.toFixed(2)}
            >
              {t("pages.earnings.colIncome")}:{" "}
              <span className="whitespace-nowrap">
                {formatRd(structure.income)}
              </span>
            </p>
          </section>

          <section className="ganancias-hero ganancias-hero--out rounded-2xl p-5 shadow-soft">
            <h2 className="text-base font-extrabold tracking-wide">
              {t("pages.earnings.egresosTitle")}
            </h2>
            <p
              className="ganancias-hero__value font-brand mt-2"
              data-testid="ganancias-egresos"
              data-value={structure.egresos.toFixed(2)}
            >
              {formatRd(structure.egresos)}
            </p>
            <ul className="ganancias-hero__rows space-y-2 text-sm font-bold">
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.maintApts")}</span>
                <span
                  className="whitespace-nowrap tabular-nums"
                  data-testid="ganancias-maint-apts"
                  data-value={structure.maintApts.toFixed(2)}
                >
                  {formatRd(structure.maintApts)}
                </span>
              </li>
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.maintAreas")}</span>
                <span
                  className="whitespace-nowrap tabular-nums"
                  data-testid="ganancias-maint-areas"
                  data-value={structure.maintAreas.toFixed(2)}
                >
                  {formatRd(structure.maintAreas)}
                </span>
              </li>
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.legalRow")}</span>
                <span
                  className="whitespace-nowrap tabular-nums"
                  data-testid="ganancias-legal"
                  data-value={structure.legal.toFixed(2)}
                >
                  {formatRd(structure.legal)}
                </span>
              </li>
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.salariesRow")}</span>
                <span
                  className="whitespace-nowrap tabular-nums"
                  data-testid="ganancias-salaries"
                  data-value={(structure.salaries ?? 0).toFixed(2)}
                >
                  {formatRd(structure.salaries ?? 0)}
                </span>
              </li>
            </ul>
          </section>

          <section className="ganancias-hero ganancias-hero--gap rounded-2xl p-5 shadow-soft">
            <h2 className="text-base font-extrabold tracking-wide">
              {t("pages.earnings.colFaltante")}
            </h2>
            <p
              className="ganancias-hero__value font-brand mt-2"
              data-testid="ganancias-faltante"
              data-value={rentPending.toFixed(2)}
            >
              {formatRd(rentPending)}
            </p>
            <p className="ganancias-hero__sub mt-2 text-sm font-semibold text-[var(--muted)]">
              {t("pages.earnings.colFaltanteHint")}
            </p>
            {structure.faltante > 0 ? (
              <p
                className="mt-2 text-sm font-bold tabular-nums"
                data-testid="ganancias-expense-gap"
                data-value={structure.faltante.toFixed(2)}
                title={t("pages.earnings.faltanteHint")}
              >
                {t("pages.earnings.faltanteTitle")}:{" "}
                <span className="whitespace-nowrap">
                  {formatRd(structure.faltante)}
                </span>
              </p>
            ) : null}
          </section>
        </div>
      ) : null}

      {report?.monthly?.length ? (
        <div className="mb-4">
          <GananciasTrendChart
            title={t("pages.earnings.chartTitle", { year })}
            points={report.monthly}
          />
        </div>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Panel>
          <PanelBody>
            <span className="tone-pill tone-pill--gain">
              {t("pages.earnings.bestApt")}
            </span>
            <p className="mt-1 text-[0.68rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
              {aptFilterActive
                ? t("pages.earnings.rankScopeFilter")
                : t("pages.earnings.rankScopeAll")}
            </p>
            {scopedBestApt ? (
              <>
                <h3 className="font-brand mt-2 text-xl font-semibold text-[var(--ink)] dark:text-white">
                  {scopedBestApt.section}
                  {scopedBestApt.apartment}
                </h3>
                <p className="text-sm font-medium text-[var(--ink)] dark:text-white">
                  {scopedBestApt.tenantName}
                </p>
                <p
                  className={`mt-2 text-xl font-extrabold whitespace-nowrap tabular-nums ${
                    scopedBestApt.gain === 0
                      ? "text-[var(--ink)] dark:text-white"
                      : moneyClass(scopedBestApt.gain)
                  }`}
                >
                  {formatRd(scopedBestApt.gain)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[var(--ink)] dark:text-white">
                {t("pages.earnings.noData")}
              </p>
            )}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelBody>
            <span className="inline-flex rounded-full bg-black/[0.06] px-2.5 py-1 text-xs font-extrabold text-[var(--ink)] dark:bg-white/15 dark:text-white">
              {t("pages.earnings.worstApt")}
            </span>
            <p className="mt-1 text-[0.68rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
              {aptFilterActive
                ? t("pages.earnings.rankScopeFilter")
                : t("pages.earnings.rankScopeAll")}
            </p>
            {scopedWorstApt ? (
              <>
                <h3 className="font-brand mt-2 text-xl font-semibold text-[var(--ink)] dark:text-white">
                  {scopedWorstApt.section}
                  {scopedWorstApt.apartment}
                </h3>
                <p className="text-sm font-medium text-[var(--ink)] dark:text-white">
                  {scopedWorstApt.tenantName}
                </p>
                <p
                  className={`mt-2 text-xl font-extrabold whitespace-nowrap tabular-nums ${
                    scopedWorstApt.gain === 0
                      ? "text-[var(--ink)] dark:text-white"
                      : moneyClass(scopedWorstApt.gain)
                  }`}
                >
                  {formatRd(scopedWorstApt.gain)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[var(--ink)] dark:text-white">
                {t("pages.earnings.noData")}
              </p>
            )}
          </PanelBody>
        </Panel>
      </div>

      <Panel className="ganancias-apts-panel">
        <PanelHead
          title={t("pages.earnings.panelTitle")}
          meta={
            <span className="text-sm text-[var(--muted)]">
              {t("pages.earnings.panelMeta", { period: periodLabel })}
            </span>
          }
        />
        <div className="overflow-x-auto" data-testid="ganancias-apts-panel">
          <table className="ganancias-table w-full min-w-[820px] text-sm">
            <colgroup>
              <col style={{ width: "28%" }} />
              <col style={{ width: "14%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "12%" }} />
              <col style={{ width: "17%" }} />
              <col style={{ width: "17%" }} />
            </colgroup>
            <thead>
              <tr className="border-b border-[var(--line)] bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
                {sortColumns.map(([key, labelKey]) => {
                  const label = t(labelKey);
                  const active = sortKey === key;
                  return (
                    <th key={key} className="px-3 py-2.5">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          className="inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-[var(--ink)]"
                          aria-label={t("pages.earnings.sortLabel", { label })}
                          aria-pressed={active}
                          data-testid={`ganancias-sort-${key}`}
                          onClick={() => toggleSort(key)}
                        >
                          {label}
                          <span
                            aria-hidden
                            className={`text-[0.85rem] normal-case ${active ? "" : "opacity-40"}`}
                          >
                            {active ? (sortDir === "desc" ? "↓" : "↑") : "↕"}
                          </span>
                        </button>
                        {key === "apt" ? (
                          <button
                            ref={aptFilterBtnRef}
                            type="button"
                            className={`inline-grid h-6 w-6 place-items-center rounded-md border text-[0.7rem] transition-colors ${
                              aptFilterActive || aptFilterOpen
                                ? "border-[var(--green-700)] bg-[var(--green-700)] text-white"
                                : "border-[var(--line)] text-[var(--muted)] hover:border-[var(--green-700)] hover:text-[var(--ink)]"
                            }`}
                            aria-label={t("pages.earnings.filterApt")}
                            aria-expanded={aptFilterOpen}
                            aria-haspopup="dialog"
                            data-testid="ganancias-apt-filter"
                            onClick={openAptFilter}
                          >
                            <svg
                              viewBox="0 0 16 16"
                              width="12"
                              height="12"
                              aria-hidden="true"
                              fill="currentColor"
                            >
                              <path d="M1.5 2.5h13l-4.5 5.2V13l-4-1.5V7.7L1.5 2.5z" />
                            </svg>
                          </button>
                        ) : null}
                      </div>
                    </th>
                  );
                })}
              </tr>
            </thead>
            <tbody>
              {pageRows.map((row) => (
                <tr
                  key={row.key}
                  className="border-t border-[var(--line)] even:bg-black/[0.02] dark:even:bg-white/[0.03]"
                  data-testid={`ganancias-apt-${row.section}${row.apartment}`}
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="tone-chip tone-chip--gain h-8 w-8">
                        {row.section}
                        {row.apartment}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate font-extrabold">
                          {row.tenantName}
                        </strong>
                        <span className="text-xs text-[var(--muted)]">
                          {t("pages.earnings.unitLabel", {
                            unit: `${row.section}${row.apartment}`,
                          })}
                          {row.apartment}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td
                    className="px-3 py-2.5 font-bold tabular-nums whitespace-nowrap"
                    data-testid={`ganancias-apt-income-${row.section}${row.apartment}`}
                    data-value={row.income.toFixed(2)}
                  >
                    {formatRd(row.income)}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-bold tabular-nums whitespace-nowrap ${row.legal ? "text-[var(--loss)]" : "text-[var(--muted)]"}`}
                    data-testid={`ganancias-apt-legal-${row.section}${row.apartment}`}
                    data-value={row.legal.toFixed(2)}
                  >
                    {row.legal ? formatRd(row.legal) : "—"}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-bold tabular-nums whitespace-nowrap ${row.maint ? "text-[var(--loss)]" : "text-[var(--muted)]"}`}
                    data-testid={`ganancias-apt-maint-${row.section}${row.apartment}`}
                    data-value={row.maint.toFixed(2)}
                  >
                    {row.maint ? formatRd(row.maint) : "—"}
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    <span
                      className={`tone-pill tabular-nums whitespace-nowrap ${
                        row.gain > 0
                          ? "tone-pill--gain"
                          : row.gain < 0
                            ? "tone-pill--loss"
                            : "tone-pill--neutral"
                      }`}
                      data-testid={`ganancias-apt-gain-${row.section}${row.apartment}`}
                      data-value={row.gain.toFixed(2)}
                      data-zero={row.gain === 0 ? "true" : undefined}
                    >
                      {formatRd(row.gain)}
                    </span>
                  </td>
                  <td className="px-3 py-2.5 whitespace-nowrap">
                    {canGenerateReceipt && row.tenantId && mode === "month" ? (
                      <Link
                        to={`/recibo?tenantId=${row.tenantId}&year=${year}&month=${month}`}
                        className={`tone-pill tabular-nums whitespace-nowrap cursor-pointer transition-opacity hover:opacity-90 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)] ${
                          row.faltante > 0
                            ? "tone-pill--loss"
                            : "tone-pill--neutral"
                        }`}
                        title={t("pages.earnings.goToReceiptTooltip")}
                        aria-label={t("pages.earnings.goToReceiptTooltip")}
                        data-testid={`ganancias-apt-faltante-${row.section}${row.apartment}`}
                        data-value={row.faltante.toFixed(2)}
                      >
                        {formatRd(row.faltante)}
                      </Link>
                    ) : (
                      <span
                        className={`tone-pill tabular-nums whitespace-nowrap ${
                          row.faltante > 0
                            ? "tone-pill--loss"
                            : "tone-pill--neutral"
                        }`}
                        data-testid={`ganancias-apt-faltante-${row.section}${row.apartment}`}
                        data-value={row.faltante.toFixed(2)}
                      >
                        {formatRd(row.faltante)}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
              {pageRows.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-3 py-8 text-center text-[var(--muted)]"
                  >
                    {t("pages.earnings.empty")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <PanelBody className="border-t border-[var(--line)]">
          <div
            className="flex flex-wrap items-center justify-between gap-3"
            data-testid="ganancias-apt-pagination"
          >
            <p
              className="m-0 text-sm text-[var(--muted)]"
              data-testid="ganancias-apt-results"
            >
              {filteredApts.length === 0
                ? t("pages.earnings.resultsZero")
                : t("pages.earnings.resultsRange", {
                    from,
                    to,
                    total: filteredApts.length,
                  })}
            </p>
            <div className="flex items-center gap-2">
              <BtnGhost
                type="button"
                className="text-xs"
                disabled={safePage <= 1}
                data-testid="ganancias-apt-prev"
                onClick={() => setPage((p) => Math.max(1, p - 1))}
              >
                {t("pages.earnings.prev")}
              </BtnGhost>
              <span
                className="text-sm font-bold tabular-nums"
                data-testid="ganancias-apt-page"
              >
                {safePage} / {totalPages}
              </span>
              <BtnGhost
                type="button"
                className="text-xs"
                disabled={safePage >= totalPages}
                data-testid="ganancias-apt-next"
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              >
                {t("pages.earnings.next")}
              </BtnGhost>
            </div>
          </div>
        </PanelBody>
      </Panel>

      {aptFilterOpen
        ? createPortal(
            <div
              ref={aptFilterMenuRef}
              role="dialog"
              aria-label={t("pages.earnings.filterApt")}
              data-testid="ganancias-apt-filter-menu"
              className="fixed z-[80] w-[min(18rem,calc(100vw-1.5rem))] rounded-xl border border-[var(--line)] bg-[var(--surface)] p-2 shadow-[0_16px_40px_rgba(6,38,28,0.22)]"
              style={{ top: aptFilterPos.top, left: aptFilterPos.left }}
            >
              <SearchField
                className="mb-2"
                value={aptFilterQuery}
                onChange={(e) => setAptFilterQuery(e.target.value)}
                placeholder={t("pages.earnings.filterSearch")}
                aria-label={t("pages.earnings.filterSearch")}
                data-testid="ganancias-apt-filter-search"
                autoFocus
              />
              <label className="mb-1 flex cursor-pointer items-center gap-2 rounded-lg px-2 py-1.5 text-sm font-bold hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">
                <input
                  type="checkbox"
                  checked={
                    selectedAptKeys == null ||
                    selectedAptKeys.length === allAptKeys.length
                  }
                  onChange={toggleSelectAllApts}
                  data-testid="ganancias-apt-filter-all"
                />
                <span>{t("pages.earnings.filterSelectAll")}</span>
              </label>
              <ul className="m-0 max-h-56 list-none overflow-y-auto p-0">
                {filterOptions.map((row) => {
                  const unit = `${row.section}${row.apartment}`;
                  return (
                    <li key={row.key}>
                      <label className="flex cursor-pointer items-start gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-black/[0.04] dark:hover:bg-white/[0.06]">
                        <input
                          type="checkbox"
                          className="mt-0.5"
                          checked={isAptChecked(row.key)}
                          onChange={() => toggleAptKey(row.key)}
                          data-testid={`ganancias-apt-filter-opt-${unit}`}
                        />
                        <span className="min-w-0">
                          <strong className="block truncate font-extrabold">
                            {unit}
                          </strong>
                          <span className="block truncate text-xs text-[var(--muted)]">
                            {row.tenantName}
                          </span>
                        </span>
                      </label>
                    </li>
                  );
                })}
                {filterOptions.length === 0 ? (
                  <li className="px-2 py-3 text-center text-xs text-[var(--muted)]">
                    {t("pages.earnings.filterEmpty")}
                  </li>
                ) : null}
              </ul>
            </div>,
            document.body,
          )
        : null}
    </div>
  );
}
