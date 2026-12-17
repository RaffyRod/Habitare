import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { StatusPill } from "../components/StatusPill";
import { TablePagination } from "../components/TablePagination";
import {
  DashboardPeriodMeta,
  type DashboardPeriod,
} from "../components/DashboardPeriodMeta";
import {
  AptBadge,
  type AptBadgeStatus,
  PageHeader,
  Panel,
  PanelHead,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { canManageConfig, canPrintReceipts, userHas } from "../lib/auth";
import { formatRd } from "../lib/money";
import { getDefaultBillingPeriod } from "../lib/billingPeriod";
import {
  formatReminderStartLabel,
  loadReminderStartHour,
} from "../lib/collectionReminders";
import { receiptListedAmount } from "../lib/paymentHistory";
import {
  isPaymentDueWithinUpcomingDays,
  nextPaymentDateAfterToday,
  shouldSendReminderToday,
} from "../lib/paymentDay";
import { isRentDueInMonth } from "../lib/rentRecurrence";
import { paginateItems, TABLE_PAGE_SIZE } from "../lib/tablePagination";
import { tenantMatchesExpiryFilter } from "../lib/tenantExpiry";
import type { TenantDto } from "../types/tenant";

type ReceiptDto = {
  id: string;
  tenantId: string;
  type: string;
  status: "pagado" | "parcial" | "pendiente" | "anulado" | string;
  amount: number;
  periodYear: number;
  periodMonth: number;
  details?: Record<string, unknown> | null;
};

type CobroFilter = "all" | AptBadgeStatus;

type CobroRow = TenantDto & {
  cobroStatus: AptBadgeStatus;
  /** Remaining alquiler for the selected period (expected − cobrado). */
  shortfall: number;
};

/**
 * Collected alquiler for a tenant among period receipts (pagado + abonos).
 */
function collectedAlquilerForTenant(
  tenantId: string,
  receipts: ReceiptDto[],
): number {
  let collected = 0;
  for (const r of receipts) {
    if (r.tenantId !== tenantId) continue;
    if (r.type !== "alquiler") continue;
    if (r.status !== "pagado" && r.status !== "parcial") continue;
    collected += receiptListedAmount({
      id: r.id,
      tenantId: r.tenantId,
      type: r.type,
      issueDate: "",
      periodYear: r.periodYear,
      periodMonth: r.periodMonth,
      amount: r.amount,
      status: r.status === "parcial" ? "parcial" : "pagado",
      details: r.details ?? null,
    });
  }
  return collected;
}

/**
 * Badge from remaining balance — never "ok" solely because a pagado receipt
 * exists when expected rent still exceeds cobrado (rent adjust / short receipt).
 */
function cobroStatusFromShortfall(
  expected: number,
  collected: number,
): AptBadgeStatus {
  const shortfall = Math.max(
    0,
    (Number(expected) || 0) - Math.max(0, collected),
  );
  if (shortfall <= 0) return "ok";
  if (collected > 0) return "partial";
  return "pending";
}

type MonthCollected = {
  income: number;
};

/**
 * Home metrics: live Cobrado (stack hero) + real tenant/receipt/contract counts.
 */
export function DashboardPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const location = useLocation();
  const canReadGanancias = userHas(user, "pages.ganancias");
  const canViewTenants = userHas(user, "tenants.view");
  const canViewReceipts = userHas(user, "receipts.view");
  const canGenerateReceipt = canPrintReceipts(user);
  const canViewHistory = userHas(user, "pages.receipts_history");
  const canOpenConfig = canManageConfig(user);

  const now = useMemo(() => new Date(), []);
  const dateLocale = locale === "en" ? "en-US" : "es-DO";

  const [period, setPeriod] = useState<DashboardPeriod>(() =>
    getDefaultBillingPeriod(now),
  );
  const year = period.year;
  const month = period.month;

  const [collectedMonth, setCollectedMonth] = useState<number | null>(null);
  /** SSOT pending rent from Contabilidad API (active apt shortfalls). */
  const [rentPendingMonth, setRentPendingMonth] = useState<number | null>(null);
  /** Active apts with faltante > 0 from Contabilidad (pending + parcial shortfalls). */
  const [rentOwingAptCount, setRentOwingAptCount] = useState<number | null>(
    null,
  );
  /** Contabilidad faltante by tenantId for Cobros badges (period rate − cobrado). */
  const [faltanteByTenantId, setFaltanteByTenantId] = useState<
    Record<string, number>
  >({});
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  /** Receipts for the live collection period (billing mode) — reminder lists. */
  const [collectionReceipts, setCollectionReceipts] = useState<ReceiptDto[]>(
    [],
  );
  const [availablePeriods, setAvailablePeriods] = useState<DashboardPeriod[]>(
    [],
  );
  const collectionPeriod = useMemo(() => getDefaultBillingPeriod(now), [now]);
  const [loading, setLoading] = useState(true);
  /** Bump on tab focus so paying a receipt then returning refreshes Falta. */
  const [dataEpoch, setDataEpoch] = useState(0);
  const quietRefreshRef = useRef(false);
  const [cobroFilter, setCobroFilter] = useState<CobroFilter>("pending");
  const [montoSortDir, setMontoSortDir] = useState<"asc" | "desc" | null>(null);
  const [cobrosPage, setCobrosPage] = useState(1);

  function onPeriodChange(next: DashboardPeriod) {
    setPeriod(next);
    setCobrosPage(1);
  }

  useEffect(() => {
    function onBillingModeChanged() {
      setPeriod(getDefaultBillingPeriod(new Date()));
      setCobrosPage(1);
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
    function bumpQuietRefresh() {
      quietRefreshRef.current = true;
      setDataEpoch((n) => n + 1);
    }
    function refreshIfVisible() {
      if (document.visibilityState === "visible") bumpQuietRefresh();
    }
    document.addEventListener("visibilitychange", refreshIfVisible);
    window.addEventListener("focus", bumpQuietRefresh);
    return () => {
      document.removeEventListener("visibilitychange", refreshIfVisible);
      window.removeEventListener("focus", bumpQuietRefresh);
    };
  }, []);

  useEffect(() => {
    if (!token || !canViewReceipts) {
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
  }, [token, canViewReceipts]);

  useEffect(() => {
    if (!token) {
      setLoading(false);
      return;
    }
    let cancelled = false;
    const quiet = quietRefreshRef.current;
    quietRefreshRef.current = false;
    if (!quiet) setLoading(true);

    const tasks: Promise<void>[] = [];

    if (canReadGanancias) {
      const params = new URLSearchParams({
        year: String(year),
        month: String(month),
      });
      tasks.push(
        apiRequest<{
          structure: MonthCollected;
          rentPending?: number;
          apartments?: Array<{
            faltante?: number;
            isActive?: boolean;
            tenantId?: string | null;
          }>;
        }>(`/api/ganancias?${params.toString()}`, { token }).then((data) => {
          if (cancelled) return;
          setCollectedMonth(data.structure.income);
          const apts = data.apartments ?? [];
          const activeShortfalls = apts.filter(
            (a) =>
              a.isActive !== false && Math.max(0, Number(a.faltante) || 0) > 0,
          );
          setRentOwingAptCount(activeShortfalls.length);
          const byTenant: Record<string, number> = {};
          for (const a of apts) {
            if (a.isActive === false) continue;
            const tid = a.tenantId;
            if (!tid) continue;
            byTenant[tid] = Math.max(0, Number(a.faltante) || 0);
          }
          setFaltanteByTenantId(byTenant);
          const fromApi = Number(data.rentPending);
          if (Number.isFinite(fromApi)) {
            setRentPendingMonth(Math.max(0, fromApi));
          } else {
            // Legacy servers: sum active apt shortfalls.
            setRentPendingMonth(
              apts
                .filter((a) => a.isActive !== false)
                .reduce(
                  (sum, a) => sum + Math.max(0, Number(a.faltante) || 0),
                  0,
                ),
            );
          }
        }),
      );
    } else {
      setCollectedMonth(null);
      setRentPendingMonth(null);
      setRentOwingAptCount(null);
      setFaltanteByTenantId({});
    }

    if (canViewTenants) {
      tasks.push(
        apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }).then(
          (data) => {
            if (!cancelled) setTenants(data.items);
          },
        ),
      );
    }

    if (canViewReceipts) {
      const loadAlquiler = (periodYear: number, periodMonth: number) => {
        const params = new URLSearchParams({
          periodYear: String(periodYear),
          periodMonth: String(periodMonth),
          type: "alquiler",
        });
        return apiRequest<{ items: ReceiptDto[] }>(
          `/api/receipts?${params.toString()}`,
          { token },
        );
      };

      const sameCollectionPeriod =
        year === collectionPeriod.year && month === collectionPeriod.month;

      tasks.push(
        loadAlquiler(year, month).then((data) => {
          if (cancelled) return;
          setReceipts(data.items);
          if (sameCollectionPeriod) setCollectionReceipts(data.items);
        }),
      );
      if (!sameCollectionPeriod) {
        tasks.push(
          loadAlquiler(collectionPeriod.year, collectionPeriod.month).then(
            (data) => {
              if (!cancelled) setCollectionReceipts(data.items);
            },
          ),
        );
      }
    } else {
      setCollectionReceipts([]);
    }

    void Promise.all(tasks)
      .catch((err: Error) => {
        if (!cancelled) toast.error(err.message);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [
    token,
    canReadGanancias,
    canViewTenants,
    canViewReceipts,
    year,
    month,
    collectionPeriod.year,
    collectionPeriod.month,
    dataEpoch,
    location.key,
    toast,
  ]);

  const activeTenants = useMemo(
    () => tenants.filter((t) => t.isActive),
    [tenants],
  );

  const receiptsThisMonth = receipts.length;

  const contractsExpiring = useMemo(
    () =>
      activeTenants.filter((t) =>
        tenantMatchesExpiryFilter(t.contractExpiresOn, "30", now),
      ).length,
    [activeTenants, now],
  );

  /** Tenants with full alquiler cobrado for the live collection period. */
  const fullyPaidCollectionIds = useMemo(() => {
    const ids = new Set<string>();
    for (const t of activeTenants) {
      const collected = collectedAlquilerForTenant(t.id, collectionReceipts);
      if (
        cobroStatusFromShortfall(Number(t.rentAmount) || 0, collected) === "ok"
      ) {
        ids.add(t.id);
      }
    }
    return ids;
  }, [activeTenants, collectionReceipts]);

  const todayReminders = useMemo(
    () =>
      activeTenants
        .filter((t) => {
          if (fullyPaidCollectionIds.has(t.id)) return false;
          if (!isRentDueInMonth(t, now.getMonth() + 1, now.getFullYear())) {
            return false;
          }
          const day = Number(t.paymentDay);
          return Number.isFinite(day) && shouldSendReminderToday(day, now);
        })
        .sort((a, b) =>
          `${a.section}${a.apartment}`.localeCompare(
            `${b.section}${b.apartment}`,
            "es",
          ),
        ),
    [activeTenants, now, fullyPaidCollectionIds],
  );

  const UPCOMING_COBRO_DAYS = 15;

  const upcomingCobros = useMemo(() => {
    const rows: Array<TenantDto & { dueOn: Date }> = [];
    for (const t of activeTenants) {
      if (fullyPaidCollectionIds.has(t.id)) continue;
      const day = Number(t.paymentDay);
      if (!Number.isFinite(day)) continue;
      if (!isPaymentDueWithinUpcomingDays(day, UPCOMING_COBRO_DAYS, now)) {
        continue;
      }
      const dueOn = nextPaymentDateAfterToday(day, now);
      if (!dueOn) continue;
      if (!isRentDueInMonth(t, dueOn.getMonth() + 1, dueOn.getFullYear())) {
        continue;
      }
      rows.push({ ...t, dueOn });
    }
    rows.sort(
      (a, b) =>
        a.dueOn.getTime() - b.dueOn.getTime() ||
        `${a.section}${a.apartment}`.localeCompare(
          `${b.section}${b.apartment}`,
          "es",
        ),
    );
    return rows;
  }, [activeTenants, now, fullyPaidCollectionIds]);

  const monthCobros = useMemo<CobroRow[]>(() => {
    const useApiFaltante =
      canReadGanancias && Object.keys(faltanteByTenantId).length > 0;
    return activeTenants
      .filter((t) => isRentDueInMonth(t, month, year))
      .map((t) => {
        const collected = collectedAlquilerForTenant(t.id, receipts);
        const expected = Number(t.rentAmount) || 0;
        const shortfall = useApiFaltante
          ? (faltanteByTenantId[t.id] ?? Math.max(0, expected - collected))
          : Math.max(0, expected - collected);
        const cobroStatus: AptBadgeStatus =
          shortfall <= 0 ? "ok" : collected > 0 ? "partial" : "pending";
        return { ...t, cobroStatus, shortfall };
      })
      .sort((a, b) =>
        `${a.section}${a.apartment}`.localeCompare(
          `${b.section}${b.apartment}`,
          "es",
        ),
      );
  }, [
    activeTenants,
    receipts,
    month,
    year,
    canReadGanancias,
    faltanteByTenantId,
  ]);

  const cobroCounts = useMemo(() => {
    let ok = 0;
    let partial = 0;
    let pending = 0;
    for (const row of monthCobros) {
      if (row.cobroStatus === "ok") ok += 1;
      else if (row.cobroStatus === "partial") partial += 1;
      else pending += 1;
    }
    return { ok, partial, pending, total: monthCobros.length };
  }, [monthCobros]);

  const filteredCobros = useMemo(() => {
    const base =
      cobroFilter === "all"
        ? [...monthCobros]
        : monthCobros.filter((r) => r.cobroStatus === cobroFilter);
    if (montoSortDir == null) return base;
    const dir = montoSortDir === "desc" ? -1 : 1;
    base.sort(
      (a, b) =>
        (Number(a.rentAmount) - Number(b.rentAmount)) * dir ||
        `${a.section}${a.apartment}`.localeCompare(
          `${b.section}${b.apartment}`,
          "es",
        ),
    );
    return base;
  }, [monthCobros, cobroFilter, montoSortDir]);

  const { slice: pagedCobros, safePage: cobrosSafePage } = useMemo(
    () => paginateItems(filteredCobros, cobrosPage, TABLE_PAGE_SIZE),
    [filteredCobros, cobrosPage],
  );

  /** Fallback when Contabilidad is unavailable (same formula, current rentAmount). */
  const expectedMonthRentFallback = useMemo(
    () =>
      activeTenants.reduce((sum, t) => {
        if (!isRentDueInMonth(t, month, year)) return sum;
        return sum + (Number(t.rentAmount) || 0);
      }, 0),
    [activeTenants, month, year],
  );

  const receiptsCollectedMonth = useMemo(() => {
    let sum = 0;
    for (const r of receipts) {
      if (r.type !== "alquiler") continue;
      if (r.status !== "pagado" && r.status !== "parcial") continue;
      sum += receiptListedAmount({
        id: r.id,
        tenantId: r.tenantId,
        type: r.type,
        issueDate: "",
        periodYear: r.periodYear,
        periodMonth: r.periodMonth,
        amount: r.amount,
        status: r.status === "parcial" ? "parcial" : "pagado",
        details: r.details ?? null,
      });
    }
    return sum;
  }, [receipts]);

  /**
   * Same figure as Contabilidad → Cobrado (API structure.income SSOT).
   * Do not re-sum apt rows client-side — that diverges when tenant lists lag.
   */
  const activeCollectedMonth = useMemo(() => {
    if (canReadGanancias) {
      if (collectedMonth == null) return null;
      return Math.max(0, collectedMonth);
    }
    if (canViewReceipts) return receiptsCollectedMonth;
    return null;
  }, [
    canReadGanancias,
    canViewReceipts,
    collectedMonth,
    receiptsCollectedMonth,
  ]);

  /**
   * Falta por cobrar — Contabilidad `rentPending` SSOT (period rate − cobrado).
   * Fallback: sum of Cobros row shortfalls (never pending-only / never "any pagado").
   */
  const pendingCollect = useMemo(() => {
    if (!canViewTenants) return null;
    if (canReadGanancias) {
      if (rentPendingMonth == null) return null;
      return rentPendingMonth;
    }
    if (canViewReceipts) {
      return monthCobros.reduce((sum, row) => sum + row.shortfall, 0);
    }
    if (activeCollectedMonth == null) return null;
    return Math.max(0, expectedMonthRentFallback - activeCollectedMonth);
  }, [
    canViewTenants,
    canViewReceipts,
    canReadGanancias,
    monthCobros,
    rentPendingMonth,
    activeCollectedMonth,
    expectedMonthRentFallback,
  ]);

  /** People with remaining balance this period (pending + parcial), never pending-only. */
  const owingCobroCount = useMemo(() => {
    if (canReadGanancias && rentOwingAptCount != null) return rentOwingAptCount;
    return monthCobros.filter((row) => row.shortfall > 0).length;
  }, [canReadGanancias, rentOwingAptCount, monthCobros]);

  const collectedDisplay = activeCollectedMonth;
  const collectedValue = loading
    ? "…"
    : collectedDisplay == null
      ? "—"
      : formatRd(collectedDisplay);

  const pendingCollectValue = loading
    ? "…"
    : pendingCollect == null
      ? "—"
      : formatRd(pendingCollect);

  const noActiveCollections =
    !loading &&
    activeCollectedMonth != null &&
    activeCollectedMonth === 0 &&
    (pendingCollect ?? 0) > 0;

  const monthName = (() => {
    const raw = new Date(year, month - 1, 1).toLocaleDateString(dateLocale, {
      month: "long",
    });
    return raw.charAt(0).toUpperCase() + raw.slice(1);
  })();
  const monthLabel = new Date(year, month - 1, 1).toLocaleDateString(
    dateLocale,
    {
      month: "long",
      year: "numeric",
    },
  );

  return (
    <div className="dashboard-page">
      <PageHeader
        title={t("pages.dashboard.title")}
        description={
          <DashboardPeriodMeta
            period={period}
            onChange={onPeriodChange}
            availablePeriods={availablePeriods}
          />
        }
        actions={
          <div className="flex flex-col items-stretch gap-2 sm:items-end">
            <p className="dashboard-hello font-brand text-right text-[1.15rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
              {t("pages.dashboard.helloName", {
                name: user?.displayName ?? "—",
              })}
            </p>
            <div className="flex flex-wrap justify-end gap-2">
              {canViewHistory ? (
                <Link
                  to="/historial"
                  className="rounded-xl border border-[var(--line)] px-4 py-2.5 text-sm font-bold hover:bg-white/50 dark:hover:bg-white/5"
                >
                  {t("pages.dashboard.viewHistory")}
                </Link>
              ) : null}
              {canGenerateReceipt ? (
                <Link
                  to="/recibo"
                  className="rounded-xl bg-[var(--green-700)] px-4 py-2.5 text-sm font-bold text-white hover:bg-[var(--green-800)]"
                >
                  {t("pages.dashboard.newReceipt")}
                </Link>
              ) : null}
            </div>
          </div>
        }
      />

      <section className="dashboard-stack mb-6 grid gap-3">
        <div className="dashboard-stack__money">
          <article
            className="dashboard-cobrado rounded-2xl p-5 shadow-soft sm:p-6"
            data-testid="dashboard-collected-card"
          >
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div className="min-w-0">
                <div
                  className="dashboard-money-card__label"
                  data-testid="dashboard-collected-title"
                >
                  {t("pages.dashboard.statCollected", { month: monthName })}
                </div>
                <div
                  className="dashboard-cobrado__value font-brand mt-1"
                  data-testid="dashboard-collected-month"
                  data-value={
                    collectedDisplay != null
                      ? collectedDisplay.toFixed(2)
                      : undefined
                  }
                >
                  {collectedValue}
                </div>
                <div className="dashboard-money-card__hint mt-2">
                  {t("pages.dashboard.statCollectedHint")} · {monthLabel}
                </div>
              </div>
              {canReadGanancias ? (
                <Link
                  to="/ganancias"
                  className="dashboard-cobrado__link shrink-0"
                >
                  {t("pages.dashboard.viewGanancias")}
                </Link>
              ) : null}
            </div>
          </article>

          <article
            className={`dashboard-pending-collect rounded-2xl p-5 shadow-soft sm:p-6${
              noActiveCollections ? " dashboard-pending-collect--alert" : ""
            }`}
            data-testid="dashboard-pending-collect-card"
            data-alert={noActiveCollections ? "true" : undefined}
          >
            <div
              className="dashboard-money-card__label"
              data-testid="dashboard-pending-collect-title"
            >
              {t("pages.dashboard.statPendingCollect", { month: monthName })}
            </div>
            <div
              className="dashboard-pending-collect__value font-brand mt-1 tabular-nums"
              data-testid="dashboard-pending-collect"
              data-value={
                pendingCollect != null ? pendingCollect.toFixed(2) : undefined
              }
            >
              {pendingCollectValue}
            </div>
            <div className="dashboard-money-card__hint mt-2">
              {t("pages.dashboard.statPendingCollectHint")} · {monthLabel}
            </div>
          </article>
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          {[
            {
              to: canViewTenants ? "/inquilinos?status=active" : null,
              title: t("pages.dashboard.statTenants"),
              value: loading
                ? "…"
                : canViewTenants
                  ? String(activeTenants.length)
                  : "—",
              hint: t("pages.dashboard.statActiveHint"),
              testId: "dashboard-stat-tenants",
              owingCount: undefined as number | undefined,
            },
            {
              to: canViewHistory
                ? `/historial?year=${year}&month=${month}`
                : null,
              title: t("pages.dashboard.statReceipts"),
              value: loading
                ? "…"
                : canViewReceipts
                  ? String(receiptsThisMonth)
                  : "—",
              hint: t("pages.dashboard.statReceiptsHintLive", {
                n: owingCobroCount,
              }),
              testId: "dashboard-stat-receipts",
              owingCount: owingCobroCount,
            },
            {
              to: canViewTenants
                ? contractsExpiring > 0
                  ? "/inquilinos?status=active&expiry=30"
                  : "/inquilinos?status=active"
                : null,
              title: t("pages.dashboard.statContracts"),
              value: loading
                ? "…"
                : canViewTenants
                  ? String(contractsExpiring)
                  : "—",
              hint: t("pages.dashboard.statContractsHint"),
              testId: "dashboard-stat-contracts",
              owingCount: undefined as number | undefined,
            },
          ].map((item) => {
            const className =
              "rounded-2xl border border-[var(--line)] p-4 shadow-soft";
            const body = (
              <>
                <div className="font-brand text-sm font-semibold text-[var(--ink)]">
                  {item.title}
                </div>
                <div className="mt-1 font-brand text-3xl text-[var(--green-900)] dark:text-[var(--cream-100)]">
                  {item.value}
                </div>
                <div
                  className="mt-2 text-xs font-medium text-[var(--muted)]"
                  data-testid={
                    item.owingCount != null
                      ? "dashboard-owing-count"
                      : undefined
                  }
                  data-owing={
                    item.owingCount != null
                      ? String(item.owingCount)
                      : undefined
                  }
                >
                  {item.hint}
                </div>
              </>
            );
            if (item.to) {
              return (
                <Link
                  key={item.testId}
                  to={item.to}
                  data-testid={item.testId}
                  className={`${className} transition hover:border-[var(--gold-500)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--ink)]`}
                  style={{ background: "var(--surface)" }}
                >
                  {body}
                </Link>
              );
            }
            return (
              <article
                key={item.testId}
                data-testid={item.testId}
                className={className}
                style={{ background: "var(--surface)" }}
              >
                {body}
              </article>
            );
          })}
        </div>
      </section>

      <section className="mb-6 grid gap-3 md:grid-cols-3">
        {[
          canGenerateReceipt
            ? {
                to: "/recibo",
                title: t("pages.dashboard.monthlyBatch"),
                text: t("pages.dashboard.monthlyBatchText"),
              }
            : null,
          canViewHistory
            ? {
                to: "/historial",
                title: t("pages.dashboard.historicReceipt"),
                text: t("pages.dashboard.historicReceiptText"),
              }
            : null,
          canOpenConfig
            ? {
                to: "/configuracion",
                title: t("pages.dashboard.remindersFolder"),
                text: t("pages.dashboard.remindersFolderText", {
                  time: formatReminderStartLabel(
                    loadReminderStartHour(),
                    locale,
                  ),
                }),
              }
            : null,
        ]
          .filter((item): item is { to: string; title: string; text: string } =>
            Boolean(item),
          )
          .map((item) => (
            <Link
              key={item.title}
              to={item.to}
              className="rounded-2xl border border-[var(--line)] p-4 shadow-soft transition hover:border-[var(--gold-500)]"
              style={{ background: "var(--surface)" }}
            >
              <strong className="field-label block font-brand text-lg font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                {item.title}
              </strong>
              <span className="mt-1 block text-sm font-medium text-[var(--muted)]">
                {item.text}
              </span>
            </Link>
          ))}
      </section>

      <Panel className="mb-4" data-testid="dashboard-today-cobros">
        <PanelHead
          title={t("pages.dashboard.todayReminders", {
            time: formatReminderStartLabel(loadReminderStartHour(), locale),
          })}
          meta={
            <StatusPill tone={todayReminders.length ? "warn" : "info"}>
              {t("pages.dashboard.remindersDue", { n: todayReminders.length })}
            </StatusPill>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
              <tr>
                <th className="px-4 py-3">{t("pages.dashboard.colApt")}</th>
                <th className="px-4 py-3 w-full">
                  {t("pages.dashboard.colTenant")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colDayAgreed")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colAmount")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {todayReminders.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)]">
                  <td className="px-4 py-3">
                    <AptBadge>
                      {row.section}
                      {row.apartment}
                    </AptBadge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.fullName}
                  </td>
                  <td className="px-4 py-3 text-left tabular-nums whitespace-nowrap">
                    {t("pages.dashboard.dayN", { n: row.paymentDay })}
                  </td>
                  <td className="px-4 py-3 text-left font-semibold tabular-nums whitespace-nowrap">
                    {formatRd(row.rentAmount)}
                  </td>
                  <td className="px-4 py-3 text-left whitespace-nowrap">
                    <Link
                      to={`/recibo?tenantId=${row.id}&year=${collectionPeriod.year}&month=${collectionPeriod.month}`}
                      className="inline-flex whitespace-nowrap rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      {t("nav.receipts_new")}
                    </Link>
                  </td>
                </tr>
              ))}
              {!loading && todayReminders.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-[var(--muted)]"
                  >
                    {t("pages.dashboard.emptyReminders")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel className="mb-4" data-testid="dashboard-upcoming-cobros">
        <PanelHead
          title={t("pages.dashboard.upcomingCobros", {
            days: UPCOMING_COBRO_DAYS,
          })}
          meta={
            <StatusPill tone={upcomingCobros.length ? "warn" : "info"}>
              {t("pages.dashboard.upcomingCobrosDue", {
                n: upcomingCobros.length,
              })}
            </StatusPill>
          }
        />
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-sm">
            <thead className="bg-black/[0.03] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)] dark:bg-white/[0.04]">
              <tr>
                <th className="px-4 py-3">{t("pages.dashboard.colApt")}</th>
                <th className="px-4 py-3 w-full">
                  {t("pages.dashboard.colTenant")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colDueDate")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colDayAgreed")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colAmount")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {upcomingCobros.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)]">
                  <td className="px-4 py-3">
                    <AptBadge>
                      {row.section}
                      {row.apartment}
                    </AptBadge>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap">
                    {row.fullName}
                  </td>
                  <td className="px-4 py-3 text-left tabular-nums whitespace-nowrap">
                    {row.dueOn.toLocaleDateString(dateLocale, {
                      day: "2-digit",
                      month: "short",
                    })}
                  </td>
                  <td className="px-4 py-3 text-left tabular-nums whitespace-nowrap">
                    {t("pages.dashboard.dayN", { n: row.paymentDay })}
                  </td>
                  <td className="px-4 py-3 text-left font-semibold tabular-nums whitespace-nowrap">
                    {formatRd(row.rentAmount)}
                  </td>
                  <td className="px-4 py-3 text-left whitespace-nowrap">
                    <Link
                      to={`/recibo?tenantId=${row.id}&year=${collectionPeriod.year}&month=${collectionPeriod.month}`}
                      className="inline-flex whitespace-nowrap rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
                    >
                      {t("nav.receipts_new")}
                    </Link>
                  </td>
                </tr>
              ))}
              {!loading && upcomingCobros.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-4 py-8 text-center text-[var(--muted)]"
                  >
                    {t("pages.dashboard.emptyUpcomingCobros", {
                      days: UPCOMING_COBRO_DAYS,
                    })}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel>
        <PanelHead
          title={t("pages.dashboard.monthCobros")}
          meta={
            <span className="text-xs text-[var(--muted)]">
              {t("pages.dashboard.cobrosMeta", {
                ok: cobroCounts.ok,
                partial: cobroCounts.partial,
                pending: cobroCounts.pending,
              })}
            </span>
          }
        />
        <div
          className="dashboard-cobro-filters"
          role="tablist"
          aria-label={t("pages.dashboard.cobrosFilterLabel")}
        >
          {(
            [
              ["all", t("pages.dashboard.filterAll")],
              ["pending", t("pages.dashboard.filterPending")],
              ["ok", t("pages.dashboard.filterOk")],
              ["partial", t("pages.dashboard.filterPartial")],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={cobroFilter === key}
              className={`dashboard-cobro-filter${cobroFilter === key ? " is-on" : ""}`}
              onClick={() => {
                setCobroFilter(key);
                setCobrosPage(1);
              }}
            >
              {label}
            </button>
          ))}
        </div>
        <div className="overflow-x-auto">
          <table className="dashboard-cobros-table w-full min-w-[560px] text-sm">
            <colgroup>
              <col className="dashboard-cobros-table__apt" />
              <col />
              <col className="dashboard-cobros-table__monto" />
              <col className="dashboard-cobros-table__estado" />
              <col className="dashboard-cobros-table__accion" />
            </colgroup>
            <thead className="text-left text-xs font-extrabold uppercase tracking-wide text-[var(--ink)]">
              <tr>
                <th className="px-4 py-3">{t("pages.dashboard.colApt")}</th>
                <th className="px-4 py-3">{t("pages.dashboard.colTenant")}</th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  <button
                    type="button"
                    className="inline-flex items-center gap-1.5 font-extrabold tracking-wide uppercase hover:text-[var(--ink)]"
                    aria-label={t("pages.dashboard.sortAmount")}
                    aria-pressed={montoSortDir != null}
                    data-testid="dashboard-sort-monto"
                    onClick={() => {
                      setMontoSortDir((prev) =>
                        prev == null ? "desc" : prev === "desc" ? "asc" : null,
                      );
                      setCobrosPage(1);
                    }}
                  >
                    {t("pages.dashboard.colAmount")}
                    <span
                      aria-hidden
                      className={`text-[0.85rem] normal-case ${montoSortDir ? "" : "opacity-40"}`}
                    >
                      {montoSortDir == null
                        ? "↕"
                        : montoSortDir === "desc"
                          ? "↓"
                          : "↑"}
                    </span>
                  </button>
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("pages.dashboard.colStatus")}
                </th>
                <th className="px-4 py-3 text-left whitespace-nowrap">
                  {t("common.actions")}
                </th>
              </tr>
            </thead>
            <tbody>
              {pagedCobros.map((row) => (
                <tr key={row.id} className="border-t border-[var(--line)]">
                  <td className="dashboard-cobros-table__apt-cell px-4 py-3 align-middle">
                    <AptBadge status={row.cobroStatus}>
                      {row.section}
                      {row.apartment}
                    </AptBadge>
                  </td>
                  <td className="px-4 py-3 align-middle">{row.fullName}</td>
                  <td
                    className="px-4 py-3 align-middle text-left font-semibold tabular-nums whitespace-nowrap"
                    data-testid={`dashboard-cobro-shortfall-${row.section}${row.apartment}`}
                    data-shortfall={row.shortfall.toFixed(2)}
                    title={
                      row.shortfall > 0 &&
                      row.shortfall !== Number(row.rentAmount)
                        ? `${formatRd(row.shortfall)} pendiente · renta ${formatRd(row.rentAmount)}`
                        : undefined
                    }
                  >
                    {formatRd(
                      row.shortfall > 0 ? row.shortfall : row.rentAmount,
                    )}
                  </td>
                  <td className="px-4 py-3 align-middle text-left whitespace-nowrap">
                    <StatusPill
                      tone={
                        row.cobroStatus === "ok"
                          ? "ok"
                          : row.cobroStatus === "partial"
                            ? "warn"
                            : "bad"
                      }
                    >
                      {row.cobroStatus === "ok"
                        ? t("pages.dashboard.statusOk")
                        : row.cobroStatus === "partial"
                          ? t("pages.dashboard.statusPartial")
                          : t("pages.dashboard.statusNoReceipt")}
                    </StatusPill>
                  </td>
                  <td className="px-4 py-3 align-middle text-left whitespace-nowrap">
                    {canGenerateReceipt && row.cobroStatus !== "ok" ? (
                      <Link
                        to={`/recibo?tenantId=${row.id}&year=${year}&month=${month}`}
                        className="inline-flex whitespace-nowrap rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold hover:bg-black/5 dark:hover:bg-white/5"
                        data-testid={`dashboard-generate-receipt-${row.section}${row.apartment}`}
                      >
                        {t("pages.dashboard.newReceipt")}
                      </Link>
                    ) : (
                      <span className="text-xs text-[var(--muted)]">—</span>
                    )}
                  </td>
                </tr>
              ))}
              {!loading && filteredCobros.length === 0 ? (
                <tr>
                  <td
                    colSpan={5}
                    className="px-4 py-8 text-center text-[var(--muted)]"
                  >
                    {t("pages.dashboard.emptyCobrosFilter")}
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
        <TablePagination
          page={cobrosSafePage}
          totalItems={filteredCobros.length}
          onPageChange={setCobrosPage}
          testIdPrefix="dashboard-cobros"
        />
      </Panel>
    </div>
  );
}
