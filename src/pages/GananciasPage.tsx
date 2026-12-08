import { useCallback, useEffect, useMemo, useState } from "react";
import { Navigate } from "react-router-dom";
import {
  Field,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  filterSelectClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import type { MessageKey } from "../i18n/messages";
import { apiRequest } from "../lib/api";
import { userHas } from "../lib/auth";
import { formatRd } from "../lib/money";

type StructureMoney = {
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  egresos: number;
  net: number;
};

type AptRow = {
  key: string;
  section: string;
  apartment: string;
  tenantName: string;
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
};

type GananciasReport = {
  year: number;
  month: number | null;
  mode: "month" | "year";
  formulaLead: string;
  formula: string;
  structure: StructureMoney;
  apartments: AptRow[];
  bestApt: AptRow | null;
  worstApt: AptRow | null;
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

  const now = useMemo(() => new Date(), []);
  const [mode, setMode] = useState<"month" | "year">("month");
  const [year, setYear] = useState(now.getFullYear());
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [report, setReport] = useState<GananciasReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  const years = useMemo(() => {
    const y = now.getFullYear();
    return [y, y - 1, y - 2];
  }, [now]);

  const load = useCallback(async () => {
    if (!token || !canView) return;
    const params = new URLSearchParams();
    params.set("year", String(year));
    if (mode === "month") params.set("month", String(month));
    const data = await apiRequest<GananciasReport>(
      `/api/ganancias?${params.toString()}`,
      { token },
    );
    setReport(data);
    setError(null);
  }, [token, canView, year, month, mode]);

  useEffect(() => {
    void load().catch((err: Error) => {
      setError(err.message);
      toast.error(err.message);
    });
  }, [load, toast]);

  if (!canView) {
    return <Navigate to="/dashboard" replace />;
  }

  const structure = report?.structure;
  const periodLabel =
    mode === "year"
      ? `${t("common.year")} ${year}`
      : `${t(`common.month.${month}` as MessageKey)} ${year}`;

  return (
    <div className="ganancias-page">
      <PageHeader
        title={t("pages.earnings.title")}
        description={t("pages.earnings.description", { period: periodLabel })}
      />

      <Panel className="mb-4">
        <PanelBody className="flex flex-wrap items-end gap-3">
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
          <Field label={t("common.month")} htmlFor="ganancias-month">
            <select
              id="ganancias-month"
              className={filterSelectClassName()}
              value={month}
              disabled={mode === "year"}
              onChange={(e) => setMonth(Number(e.target.value))}
            >
              {MONTHS.map((_, i) => (
                <option key={i + 1} value={i + 1}>
                  {t(`common.month.${i + 1}` as MessageKey)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("common.year")} htmlFor="ganancias-year">
            <select
              id="ganancias-year"
              className={filterSelectClassName()}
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
        </PanelBody>
      </Panel>

      {error ? (
        <p className="mb-4 text-sm font-semibold text-[var(--loss)]">{error}</p>
      ) : null}

      {structure ? (
        <div className="mb-4 grid gap-3 md:grid-cols-2">
          <section className="ganancias-hero ganancias-hero--net rounded-2xl p-5 text-white shadow-soft">
            <span className="ganancias-hero__chip">
              {mode === "year"
                ? t("pages.earnings.scopeYear")
                : t("pages.earnings.scopeMonth")}
            </span>
            <h2 className="mt-3 text-base font-extrabold tracking-wide">
              {t("pages.earnings.netTitle")}
            </h2>
            <p className="font-brand mt-1 text-[clamp(2rem,1.5rem+2vw,2.75rem)] font-semibold leading-none">
              {formatRd(structure.net)}
            </p>
            <div className="mt-3 flex flex-col items-start gap-2">
              {report?.formulaLead ? (
                <span className="ganancias-hero__lead">
                  {report.formulaLead}
                </span>
              ) : null}
              <p className="text-sm font-bold leading-relaxed">
                {report?.formula}
              </p>
            </div>
            <p className="mt-3 text-sm font-extrabold">
              {formatRd(structure.income)} − {formatRd(structure.egresos)} ={" "}
              {formatRd(structure.net)}
            </p>
          </section>

          <section className="ganancias-hero ganancias-hero--out rounded-2xl p-5 text-white shadow-soft">
            <span className="ganancias-hero__chip ganancias-hero__chip--out">
              {t("pages.earnings.egresosChip")}
            </span>
            <h2 className="mt-3 text-base font-extrabold tracking-wide">
              {t("pages.earnings.egresosTitle")}
            </h2>
            <p className="font-brand mt-1 text-[clamp(2rem,1.5rem+2vw,2.75rem)] font-semibold leading-none">
              {formatRd(structure.egresos)}
            </p>
            <div className="mt-3 flex flex-col items-start gap-2">
              <span className="ganancias-hero__lead">
                {report?.formulaLead || periodLabel}
              </span>
              <p className="text-sm font-bold">
                {t("pages.earnings.egresosFormula")}
              </p>
            </div>
            <ul className="ganancias-hero__rows space-y-2 text-sm font-bold">
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.maintApts")}</span>
                <span>{formatRd(structure.maintApts)}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.maintAreas")}</span>
                <span>{formatRd(structure.maintAreas)}</span>
              </li>
              <li className="flex justify-between gap-3">
                <span>{t("pages.earnings.legalRow")}</span>
                <span>{formatRd(structure.legal)}</span>
              </li>
            </ul>
          </section>
        </div>
      ) : null}

      <div className="mb-4 grid gap-3 sm:grid-cols-2">
        <Panel>
          <PanelBody>
            <span className="inline-flex rounded-full bg-[var(--gain-soft)] px-2.5 py-1 text-xs font-extrabold text-[var(--gain)]">
              {t("pages.earnings.bestApt")}
            </span>
            {report?.bestApt ? (
              <>
                <h3 className="font-brand mt-2 text-xl font-semibold">
                  {report.bestApt.section}
                  {report.bestApt.apartment}
                </h3>
                <p className="text-sm text-[var(--muted)]">
                  {report.bestApt.tenantName}
                </p>
                <p
                  className={`mt-2 text-xl font-extrabold ${moneyClass(report.bestApt.net)}`}
                >
                  {formatRd(report.bestApt.net)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[var(--muted)]">
                {t("pages.earnings.noData")}
              </p>
            )}
          </PanelBody>
        </Panel>
        <Panel>
          <PanelBody>
            <span className="inline-flex rounded-full bg-black/[0.06] px-2.5 py-1 text-xs font-extrabold text-[var(--muted)] dark:bg-white/10">
              {t("pages.earnings.worstApt")}
            </span>
            {report?.worstApt ? (
              <>
                <h3 className="font-brand mt-2 text-xl font-semibold">
                  {report.worstApt.section}
                  {report.worstApt.apartment}
                </h3>
                <p className="text-sm text-[var(--muted)]">
                  {report.worstApt.tenantName}
                </p>
                <p
                  className={`mt-2 text-xl font-extrabold ${moneyClass(report.worstApt.net)}`}
                >
                  {formatRd(report.worstApt.net)}
                </p>
              </>
            ) : (
              <p className="mt-2 text-sm text-[var(--muted)]">
                {t("pages.earnings.noData")}
              </p>
            )}
          </PanelBody>
        </Panel>
      </div>

      <Panel>
        <PanelHead
          title={t("pages.earnings.panelTitle")}
          meta={
            <span className="text-sm text-[var(--muted)]">
              {t("pages.earnings.panelMeta", { period: periodLabel })}
            </span>
          }
        />
        <div className="overflow-x-auto">
          <table className="ganancias-table w-full min-w-[720px] text-sm">
            <colgroup>
              <col style={{ width: "32%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "15%" }} />
              <col style={{ width: "13%" }} />
              <col style={{ width: "17%" }} />
            </colgroup>
            <thead>
              <tr className="border-b border-[var(--line)] bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--muted)] dark:bg-white/[0.04]">
                <th className="px-3 py-2.5">{t("pages.earnings.colApt")}</th>
                <th className="px-3 py-2.5">{t("pages.earnings.colIncome")}</th>
                <th className="px-3 py-2.5">{t("pages.earnings.colLegal")}</th>
                <th className="px-3 py-2.5">{t("pages.earnings.colMaint")}</th>
                <th className="px-3 py-2.5">{t("pages.earnings.colNet")}</th>
              </tr>
            </thead>
            <tbody>
              {(report?.apartments ?? []).map((row) => (
                <tr
                  key={row.key}
                  className="border-t border-[var(--line)] even:bg-black/[0.02] dark:even:bg-white/[0.03]"
                >
                  <td className="px-3 py-2.5">
                    <div className="flex items-center gap-2.5">
                      <span className="inline-grid h-8 w-8 place-items-center rounded-lg bg-[var(--gain-soft)] text-xs font-extrabold text-[var(--gain)] ring-1 ring-[color-mix(in_srgb,var(--gain)_35%,transparent)]">
                        {row.section}
                        {row.apartment}
                      </span>
                      <div className="min-w-0">
                        <strong className="block truncate font-extrabold">
                          {row.tenantName}
                        </strong>
                        <span className="text-xs text-[var(--muted)]">
                          Unidad {row.section}
                          {row.apartment}
                        </span>
                      </div>
                    </div>
                  </td>
                  <td className="px-3 py-2.5 font-bold tabular-nums">
                    {formatRd(row.income)}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-bold tabular-nums ${row.legal ? "text-[var(--loss)]" : "text-[var(--muted)]"}`}
                  >
                    {row.legal ? formatRd(row.legal) : "—"}
                  </td>
                  <td
                    className={`px-3 py-2.5 font-bold tabular-nums ${row.maint ? "text-[var(--loss)]" : "text-[var(--muted)]"}`}
                  >
                    {row.maint ? formatRd(row.maint) : "—"}
                  </td>
                  <td className="px-3 py-2.5">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-1 text-xs font-extrabold tabular-nums ${
                        row.net >= 0
                          ? "bg-[var(--gain-soft)] text-[var(--gain)]"
                          : "bg-[var(--loss-soft)] text-[var(--loss)]"
                      }`}
                    >
                      {formatRd(row.net)}
                    </span>
                  </td>
                </tr>
              ))}
              {!report?.apartments.length ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-3 py-8 text-center text-[var(--muted)]"
                  >
                    {t("pages.earnings.empty")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}
