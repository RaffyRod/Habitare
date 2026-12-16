import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ColumnChoiceFilter } from "../components/ColumnChoiceFilter";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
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
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { formatRd } from "../lib/money";
import { paginateItems } from "../lib/tablePagination";
import {
  buildTenantPaymentHistory,
  summarizePaymentHistory,
  paymentStatusLabel,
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
import { getDefaultBillingPeriod } from "../lib/billingPeriod";
import { monthName } from "../lib/receiptPath";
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
  scope: "tenant" | "section" | "all";
  tenants: TenantDto[];
  tenantId: string;
  section: string;
  receipts: ReceiptLike[];
  year: number;
  monthIndex: number | null;
  type: ReceiptTypeFilter;
}): PaymentHistoryRow[] {
  const scopedTenants =
    input.scope === "tenant"
      ? input.tenants.filter((t) => t.id === input.tenantId)
      : input.scope === "section"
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
        input.scope === "tenant"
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
            input.scope === "tenant"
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
  const { t, locale } = useLocale();
  const toast = useToast();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<"tenant" | "section" | "all">("tenant");
  const [tenantId, setTenantId] = useState("");
  const [section, setSection] = useState("A");
  const [year, setYear] = useState(() => getDefaultBillingPeriod().year);
  const [monthIndex, setMonthIndex] = useState(
    () => getDefaultBillingPeriod().month - 1,
  );
  const [periodMode, setPeriodMode] = useState<"year" | "month">("year");
  const [typeFilter, setTypeFilter] = useState<ReceiptTypeFilter>("alquiler");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("Todos");
  const [page, setPage] = useState(1);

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
    void load().catch((err: Error) => {
      toast.error(err.message || t("common.couldNotLoadHistory"));
    });
    return () => {
      cancelled = true;
    };
  }, [token]);

  const selected = tenants.find((t) => t.id === tenantId) ?? null;
  const periods = useMemo(() => {
    if (scope !== "tenant" || !selected) {
      return availablePeriods(new Date(2025, 0, 1));
    }
    return availablePeriods(selected.rentStartsOn ?? selected.createdAt);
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
    if (scope === "tenant" && tenantId) {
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
    if (scope === "tenant" && !tenantId) return;
    let cancelled = false;
    setLoading(true);
    const params = new URLSearchParams();
    params.set("periodYear", String(year));
    if (scope === "tenant" && tenantId) {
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
      .catch((err: Error) => {
        if (cancelled) return;
        setReceipts([]);
        toast.error(err.message || t("common.couldNotLoadHistory"));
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

  useEffect(() => {
    setPage(1);
  }, [
    statusFilter,
    scope,
    tenantId,
    section,
    year,
    monthIndex,
    periodMode,
    typeFilter,
  ]);

  const { slice: pagedRows, safePage } = useMemo(
    () => paginateItems(rows, page),
    [rows, page],
  );

  const stats = useMemo(() => summarizePaymentHistory(allRows), [allRows]);
  const timeline = useMemo(
    () => rows.slice(0, 24).map((row) => toTimelineItem(row, locale)),
    [rows, locale],
  );

  const cardTitle =
    scope === "all"
      ? t("pages.payments.scopeAll")
      : scope === "section"
        ? `${t("pages.payments.scopeSection")} ${section}`
        : (selected?.fullName ?? t("pages.payments.scopeTenant"));

  const cardMeta =
    scope === "all"
      ? t("pages.payments.reportConsolidated")
      : scope === "section"
        ? t("pages.payments.reportSection")
        : selected
          ? t("pages.payments.cardMetaTenant", {
              apt: selected.apartment,
              section: selected.section,
              amount: selected.rentAmount.toLocaleString(
                locale === "en" ? "en-US" : "es-DO",
              ),
              day: selected.paymentDay,
            })
          : "—";

  const typeLabel =
    typeFilter === "alquiler"
      ? t("config.receiptRent")
      : t("pages.payments.typeAll");
  const periodLabel =
    periodMode === "year"
      ? String(year)
      : `${monthName(monthIndex, locale)} ${year}`;

  const statCards = [
    {
      label: t("pages.payments.statTotalPaid"),
      value: formatRd(stats.totalPaid),
      hint:
        stats.paidCount > 0
          ? stats.paidCount === 1
            ? t("pages.payments.paymentCountType", {
                type: typeLabel.toLowerCase(),
              })
            : t("pages.payments.paymentsCountType", {
                count: stats.paidCount,
                type: typeLabel.toLowerCase(),
              })
          : t("pages.payments.noPaymentsRegistered"),
    },
    {
      label: t("pages.payments.statPunctuality"),
      value: stats.punctualityPct !== null ? `${stats.punctualityPct}%` : "—",
      hint:
        stats.punctualityPct !== null
          ? t("pages.payments.punctualityHint", {
              onTime: stats.onTimeCount,
              late: stats.lateCount,
            })
          : t("pages.payments.statNoClosedPayments"),
    },
    {
      label: t("pages.payments.statAvgDelay"),
      value: stats.avgLateDays !== null ? `${stats.avgLateDays}d` : "—",
      hint:
        stats.avgLateDays !== null
          ? t("pages.payments.statInLatePay")
          : t("pages.payments.noDelays"),
    },
    {
      label: t("pages.payments.statPendingMonth"),
      value:
        stats.pendingThisMonth > 0 ? formatRd(stats.pendingThisMonth) : "—",
      hint: stats.pendingDueLabel
        ? t("pages.payments.duePendingLabel", { label: stats.pendingDueLabel })
        : t("pages.payments.noPendingBalance"),
    },
  ];

  return (
    <div>
      <PageHeader
        title={t("pages.payments.title")}
        description={t("pages.payments.description")}
        actions={
          <>
            <BtnGhost
              type="button"
              onClick={() => {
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
                a.rel = "noopener";
                document.body.appendChild(a);
                a.click();
                a.remove();
                URL.revokeObjectURL(url);
                if (!rows.length) {
                  toast.info(t("pages.payments.noRowsToExport"));
                } else {
                  toast.success(t("pages.payments.csvExported"));
                }
              }}
            >
              {t("pages.payments.exportCsv")}
            </BtnGhost>
            <BtnGhost
              type="button"
              onClick={() => {
                toast.info(t("pages.payments.openingPrinters"));
                void openSystemPrint({ pageSize: "Letter" }).then((result) => {
                  if (result.ok) {
                    toast.success(t("common.reportPrinted"));
                  } else if (
                    result.reason &&
                    result.reason !== "Impresión cancelada"
                  ) {
                    toast.error(result.reason);
                  }
                });
              }}
            >
              {t("pages.payments.printReport")}
            </BtnGhost>
            <Link to="/recibo">
              <BtnPrimary type="button">
                {t("pages.payments.registerReceipt")}
              </BtnPrimary>
            </Link>
          </>
        }
      />

      <Panel className="mb-4">
        <PanelHead
          title={t("pages.payments.panelGenerate")}
          meta={
            <StatusPill tone="info">
              {t("pages.payments.reportScope")}
            </StatusPill>
          }
        />
        <PanelBody>
          <div className="flex flex-wrap items-end gap-3">
            <Field label={t("pages.payments.fieldViewBy")}>
              <select
                className={inputClassName()}
                value={scope}
                onChange={(e) =>
                  setScope(e.target.value as "tenant" | "section" | "all")
                }
              >
                <option value="tenant">
                  {t("pages.payments.scopeTenant")}
                </option>
                <option value="section">
                  {t("pages.payments.scopeSection")}
                </option>
                <option value="all">{t("pages.payments.scopeAll")}</option>
              </select>
            </Field>
            {scope === "tenant" ? (
              <Field label={t("pages.payments.scopeTenant")}>
                <select
                  className={inputClassName()}
                  value={tenantId}
                  onChange={(e) => setTenantId(e.target.value)}
                >
                  {tenants.map((tenant) => (
                    <option key={tenant.id} value={tenant.id}>
                      {tenant.fullName} · {tenant.apartment}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            {scope === "section" ? (
              <Field label={t("pages.payments.scopeSection")}>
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
            <Field label={t("pages.payments.fieldPeriod")}>
              <select
                className={inputClassName()}
                value={periodMode}
                onChange={(e) =>
                  setPeriodMode(e.target.value as "year" | "month")
                }
              >
                <option value="year">{t("pages.payments.periodYear")}</option>
                <option value="month">{t("pages.payments.periodMonth")}</option>
              </select>
            </Field>
            <Field label={t("pages.payments.fieldYear")}>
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
              <Field label={t("pages.payments.fieldMonth")}>
                <select
                  className={inputClassName()}
                  value={monthIndex}
                  onChange={(e) => setMonthIndex(Number(e.target.value))}
                >
                  {months.map((m) => (
                    <option key={m} value={m}>
                      {monthName(m, locale)}
                    </option>
                  ))}
                </select>
              </Field>
            ) : null}
            <Field label={t("pages.payments.fieldType")}>
              <select
                className={inputClassName()}
                value={typeFilter}
                onChange={(e) =>
                  setTypeFilter(e.target.value as ReceiptTypeFilter)
                }
              >
                <option value="alquiler">{t("config.receiptRent")}</option>
                <option value="all">{t("pages.payments.typeAll")}</option>
              </select>
            </Field>
            <BtnPrimary
              type="button"
              disabled={loading}
              onClick={() => {
                void loadReceipts()
                  .then(() => {
                    toast.success(
                      t("pages.payments.historyGenerated", {
                        scope:
                          scope === "all"
                            ? t("pages.payments.paymentsScopeAll")
                            : scope === "section"
                              ? t("pages.payments.paymentsScopeSection", {
                                  section,
                                })
                              : (selected?.fullName ??
                                t("pages.payments.scopeTenant")),
                        period: periodLabel,
                      }),
                    );
                  })
                  .catch(() => {
                    toast.error(t("common.couldNotLoadHistory"));
                  });
              }}
            >
              {loading ? t("common.loading") : t("pages.payments.generate")}
            </BtnPrimary>
          </div>
          <p className="mt-3 text-xs text-[var(--muted)]">
            {t("pages.payments.dbOnly")}
            {selected && scope === "tenant"
              ? ` · ${t("pages.payments.dueDayHint", { day: selected.paymentDay })}`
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
          {scope === "tenant" && selected
            ? selected.fullName
                .split(" ")
                .slice(0, 2)
                .map((p) => p[0])
                .join("")
            : scope === "section"
              ? section
              : "MR"}
        </div>
        <div className="min-w-0 flex-1">
          <h2 className="font-brand text-xl font-semibold">{cardTitle}</h2>
          <p className="text-sm text-[var(--muted)]">{cardMeta}</p>
        </div>
      </div>

      <div className="mb-4 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {statCards.map((s) => (
          <article
            key={s.label}
            className="rounded-2xl border border-[var(--line)] p-4 shadow-soft"
            style={{ background: "var(--surface)" }}
          >
            <div className="font-brand text-sm font-semibold text-[var(--ink)]">
              {s.label}
            </div>
            <div className="mt-1 font-brand text-3xl">{s.value}</div>
            <div className="mt-2 text-xs font-medium text-[var(--muted)]">
              {s.hint}
            </div>
          </article>
        ))}
      </div>

      <div className="grid gap-4 xl:grid-cols-[1.15fr_0.85fr]">
        <Panel>
          <PanelHead
            title={t("pages.payments.panelDetail")}
            meta={
              <span className="text-xs text-[var(--muted)]">
                {periodLabel} · {typeLabel}
              </span>
            }
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
                <tr>
                  <th className="px-3 py-3">{t("pages.payments.colPeriod")}</th>
                  <th className="px-3 py-3">{t("pages.payments.colDue")}</th>
                  <th className="px-3 py-3">{t("pages.payments.colPaid")}</th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.payments.colAmount")}
                  </th>
                  <th className="px-3 py-3 text-left">
                    {t("pages.payments.colBalance")}
                  </th>
                  <th className="px-3 py-3 text-center">
                    <div className="inline-flex items-center justify-center gap-1">
                      <span>{t("pages.payments.colStatus")}</span>
                      <ColumnChoiceFilter
                        label={t("pages.payments.fieldPunctuality")}
                        options={[
                          {
                            value: "Todos",
                            label: t("pages.payments.statusAll"),
                          },
                          {
                            value: "A tiempo",
                            label: t("pages.payments.statusOnTime"),
                          },
                          {
                            value: "Tarde",
                            label: t("pages.payments.statusLate"),
                          },
                          {
                            value: "Pendiente",
                            label: t("pages.payments.statusPending"),
                          },
                          {
                            value: "Parcial",
                            label: t("pages.payments.statusPartial"),
                          },
                        ]}
                        value={statusFilter}
                        clearValue="Todos"
                        onChange={(v) => setStatusFilter(v as StatusFilter)}
                        testId="payments-status-filter"
                        align="right"
                      />
                    </div>
                  </th>
                  <th className="px-3 py-3 text-right">
                    {t("pages.payments.colDelay")}
                  </th>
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
                        ? t("pages.payments.emptyLoading")
                        : t("pages.payments.emptyHint")}
                    </td>
                  </tr>
                ) : (
                  pagedRows.map((row) => (
                    <tr
                      key={`${row.periodKey}-${row.periodLabel}-${row.receiptId ?? "x"}`}
                      className="border-t border-[var(--line)]"
                    >
                      <td className="px-3 py-3 font-semibold">
                        {row.periodLabel}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--ink)]">
                        {row.due}
                      </td>
                      <td className="px-3 py-3 tabular-nums text-[var(--ink)]">
                        {row.paid}
                      </td>
                      <td className="px-3 py-3 text-left font-semibold tabular-nums">
                        {row.amount}
                      </td>
                      <td
                        className={`px-3 py-3 text-left font-semibold tabular-nums ${
                          row.balanceValue > 0 ? "text-warn" : ""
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
                          {paymentStatusLabel(row.status, locale)}
                        </StatusPill>
                      </td>
                      <td
                        className={`px-3 py-3 text-right tabular-nums font-semibold ${
                          row.late ? "text-warn" : "text-[var(--ink)]"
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
                          className="btn-table inline-flex"
                        >
                          {row.status === "Pendiente" ||
                          row.status === "Parcial"
                            ? t("pages.payments.actionCollect")
                            : t("pages.payments.actionViewReceipt")}
                        </Link>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          <TablePagination
            page={safePage}
            totalItems={rows.length}
            onPageChange={setPage}
            testIdPrefix="payments"
          />
          <div className="flex items-center justify-between gap-3 border-t border-[var(--line)] px-4 py-3">
            <div>
              <div className="text-sm font-medium text-[var(--ink)]">
                {t("pages.payments.summaryLabel", { title: cardTitle })}
              </div>
              <div className="mt-0.5 text-sm font-medium text-[var(--ink)]">
                {stats.paidCount > 0
                  ? stats.paidCount === 1
                    ? t("pages.payments.paymentIn", { period: periodLabel })
                    : t("pages.payments.paymentsIn", {
                        count: stats.paidCount,
                        period: periodLabel,
                      })
                  : t("pages.payments.noPaymentsIn", { period: periodLabel })}
              </div>
            </div>
            <strong className="text-[var(--ink)]">
              {formatRd(stats.totalPaid)}
            </strong>
          </div>
        </Panel>

        <Panel>
          <PanelHead
            title={t("pages.payments.panelTimeline")}
            meta={
              <span className="text-xs text-[var(--muted)]">
                {t("pages.payments.timelineQuick")}
              </span>
            }
          />
          <PanelBody>
            {timeline.length === 0 ? (
              <p className="text-sm text-[var(--muted)]">
                {loading
                  ? t("common.loading")
                  : t("pages.payments.timelineEmpty")}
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
                            {t("pages.payments.timelineDue")}
                          </span>
                          <strong>{item.due}</strong>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] px-2.5 py-2 text-xs">
                          <span className="block text-[var(--muted)]">
                            {t("pages.payments.timelinePaid")}
                          </span>
                          <strong>{item.paid}</strong>
                        </div>
                        <div className="rounded-lg border border-[var(--line)] px-2.5 py-2 text-xs">
                          <span className="block text-[var(--muted)]">
                            {t("pages.payments.timelineAmount")}
                          </span>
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
