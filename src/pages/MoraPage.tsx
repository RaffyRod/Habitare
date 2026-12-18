import { useEffect, useMemo, useState } from "react";
import {
  DashboardPeriodMeta,
  type DashboardPeriod,
} from "../components/DashboardPeriodMeta";
import { NotificacionesSectionTabs } from "../components/NotificacionesSectionTabs";
import { RowActionsMenu } from "../components/RowActionsMenu";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { isPrivilegedAdmin } from "../lib/auth";
import { loadBranding, loadStoredLogoDataUrl } from "../lib/brandingStorage";
import { landlordIdLabel, loadLandlordProfile } from "../lib/landlordProfile";
import {
  getDefaultBillingPeriod,
  loadBillingCollectionMode,
  shiftBillingPeriod,
} from "../lib/billingPeriod";
import {
  listMoraEligible,
  moneyPlain,
  type MoraEligibleRow,
} from "../lib/moraEligibility";
import { buildNotificationSavePath } from "../lib/notificationPath";
import { createPrintVerification } from "../lib/documentVerification";
import { buildNotificationPrintHtml } from "../lib/notificationPrintHtml";
import { createNotificationId } from "../lib/notificationTypes";
import {
  dueDateForPeriod,
  dueDateInCalendarMonth,
} from "../lib/paymentHistory";
import { printReceiptHtml } from "../lib/print";
import { resolveReceiptLogoDataUrl } from "../lib/receiptLogo";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  Modal,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  SearchField,
  inputClassName,
} from "../components/ui";
import defaultLogoUrl from "../../design/mocks/logo.png";

type TenantDto = {
  id: string;
  fullName: string;
  section: string;
  apartment: string;
  rentAmount: number;
  paymentDay: number;
  isActive: boolean;
  rentRecurrence?: "monthly" | "annual" | null;
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  createdAt?: string | null;
};

type ReceiptDto = {
  tenantId: string;
  periodYear: number;
  periodMonth: number;
  status: string;
  type: string;
};

type MoraNotifDto = {
  id: string;
  number: string;
  tenantId: string;
  kind: string;
  periodYear: number;
  periodMonth: number;
  status: "emitida" | "cobrada" | "desestimada" | "anulada";
  currentRentAmount: number | null;
  percent: number | null;
  issueDate: string;
  statusChangedByUsername: string | null;
  statusChangedAt: string | null;
  statusReason: string | null;
  filePath: string | null;
};

function fmtLocaleDate(iso: string, intlLocale: string): string {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso;
  const [y, m, d] = iso.split("-").map(Number);
  return new Intl.DateTimeFormat(intlLocale, {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(y!, (m ?? 1) - 1, d!, 12));
}

function monthLabel(year: number, month: number, intlLocale: string): string {
  return new Intl.DateTimeFormat(intlLocale, {
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, 1, 12));
}

/**
 * Cola de mora: elegibles (≥5 días), seguimiento con estatus en DB y acciones.
 */
export function MoraPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const canAdmin = isPrivilegedAdmin(user?.role);
  const billingMode = loadBillingCollectionMode();
  const intlLocale = locale === "en" ? "en-US" : "es-DO";
  const landlord = loadLandlordProfile();
  const branding = loadBranding();

  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [receipts, setReceipts] = useState<ReceiptDto[]>([]);
  const [moras, setMoras] = useState<MoraNotifDto[]>([]);
  const [moraPercent, setMoraPercent] = useState(5);
  const [pctDraft, setPctDraft] = useState("5");
  const [pctPwd, setPctPwd] = useState("");
  const [authOpen, setAuthOpen] = useState(false);
  const [authTitle, setAuthTitle] = useState("");
  const [authPwd, setAuthPwd] = useState("");
  const [authReason, setAuthReason] = useState("");
  const [authBusy, setAuthBusy] = useState(false);
  const [authAction, setAuthAction] = useState<null | {
    type: "dismiss" | "emit" | "reopen";
    id: string;
  }>(null);
  const [busy, setBusy] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [period, setPeriod] = useState<DashboardPeriod>(() =>
    getDefaultBillingPeriod(new Date(), billingMode),
  );
  const [collectConfirmId, setCollectConfirmId] = useState<string | null>(null);
  const PAGE_SIZE = 10;

  const availablePeriods = useMemo(() => {
    const items: DashboardPeriod[] = [];
    let cursor = getDefaultBillingPeriod(new Date(), billingMode);
    for (let i = 0; i < 24; i++) {
      items.push(cursor);
      cursor = shiftBillingPeriod(cursor, -1);
    }
    return items;
  }, [billingMode]);

  useEffect(() => {
    setPeriod(getDefaultBillingPeriod(new Date(), billingMode));
  }, [billingMode]);

  async function reload() {
    if (!token) return;
    const [tRes, rRes, nRes, pRes] = await Promise.all([
      apiRequest<{ items: TenantDto[] }>("/api/tenants", { token }),
      apiRequest<{ items: ReceiptDto[] }>("/api/receipts", { token }),
      apiRequest<{ items: MoraNotifDto[] }>("/api/notifications?kind=mora", {
        token,
      }),
      apiRequest<{ moraPercent: number }>("/api/settings/mora-percent", {
        token,
      }),
    ]);
    setTenants(tRes.items);
    setReceipts(rRes.items);
    setMoras(nRes.items.filter((n) => n.kind === "mora"));
    setMoraPercent(pRes.moraPercent);
    setPctDraft(String(pRes.moraPercent));
  }

  useEffect(() => {
    void reload().catch((e: Error) => toast.error(e.message));
  }, [token]);

  const elegibles = useMemo(
    () =>
      listMoraEligible({
        tenants,
        receipts,
        notifications: moras,
        moraPercent,
        billingMode,
        periodYear: period.year,
        periodMonth: period.month,
      }),
    [tenants, receipts, moras, moraPercent, billingMode, period],
  );

  const tenantById = useMemo(() => {
    const m = new Map<string, TenantDto>();
    for (const t of tenants) m.set(t.id, t);
    return m;
  }, [tenants]);

  const filteredMoras = useMemo(() => {
    const qq = q.trim().toLowerCase();
    return moras
      .filter((n) => {
        if (n.periodYear !== period.year || n.periodMonth !== period.month) {
          return false;
        }
        if (statusFilter && n.status !== statusFilter) return false;
        if (!qq) return true;
        const t = tenantById.get(n.tenantId);
        const hay =
          `${n.number} ${t?.fullName ?? ""} ${t?.section ?? ""}${t?.apartment ?? ""}`.toLowerCase();
        return hay.includes(qq);
      })
      .sort((a, b) => b.issueDate.localeCompare(a.issueDate));
  }, [moras, statusFilter, q, tenantById, period]);

  const pages = Math.max(1, Math.ceil(filteredMoras.length / PAGE_SIZE));
  const pageRows = filteredMoras.slice(
    (page - 1) * PAGE_SIZE,
    page * PAGE_SIZE,
  );

  async function savePercent() {
    if (!token || !canAdmin) return;
    if (!pctPwd.trim()) {
      toast.error(t("pages.mora.passwordRequired"));
      return;
    }
    const n = Number(pctDraft);
    await apiRequest<{ moraPercent: number }>("/api/settings/mora-percent", {
      method: "PUT",
      token,
      body: { moraPercent: n, adminPassword: pctPwd },
    })
      .then((res) => {
        setMoraPercent(res.moraPercent);
        setPctPwd("");
        toast.success(
          t("pages.mora.percentSaved", { percent: res.moraPercent }),
        );
      })
      .catch((err: Error) => toast.error(err.message));
  }

  async function printMoraLetter(
    row: MoraEligibleRow,
    existingNumber?: string,
  ) {
    if (!token) return;
    const tenant = tenantById.get(row.tenantId);
    if (!tenant) return;
    setBusy(true);
    const notificationId = existingNumber ?? createNotificationId();
    const logoSrc = await resolveReceiptLogoDataUrl(
      loadStoredLogoDataUrl() ?? defaultLogoUrl,
    );
    const today = new Date().toISOString().slice(0, 10);
    const total = row.rentAmount + row.moraAmount;
    const idLine = landlord.idNumber
      ? `${landlordIdLabel(landlord.idType)} No. ${landlord.idNumber}`
      : null;
    const periodLabel = monthLabel(row.periodYear, row.periodMonth, intlLocale);
    const verification = await createPrintVerification(token, user, {
      docKind: "mora",
      docNumber: notificationId,
      companyName: branding.residentialName,
      periodLabel,
      apartment: `${tenant.section}${tenant.apartment}`,
      amountFormatted: `RD$ ${moneyPlain(total)}`,
      payStatus: "Mora",
      generatedAt: new Date().toISOString(),
    });
    const html = buildNotificationPrintHtml({
      kind: "mora",
      notificationId,
      logoSrc,
      siteName: branding.residentialName,
      tagline: branding.tagline,
      landlordName: landlord.name,
      landlordIdLine: idLine,
      landlordAddress: landlord.address,
      landlordPhone: landlord.phone,
      city: landlord.city,
      letterDateText: fmtLocaleDate(today, intlLocale),
      tenantName: tenant.fullName,
      unitAddress: `Apto ${tenant.section}${tenant.apartment}, ${landlord.address}`,
      contractDateText: tenant.rentStartsOn
        ? fmtLocaleDate(tenant.rentStartsOn, intlLocale)
        : "—",
      percent: moraPercent,
      currentAmountText: moneyPlain(row.rentAmount),
      newAmountText: moneyPlain(total),
      effectiveDateText: fmtLocaleDate(today, intlLocale),
      periodLabelText: periodLabel,
      dueDateText: fmtLocaleDate(row.dueIso, intlLocale),
      daysLateText: t("pages.mora.daysLate", { days: row.daysLate }),
      moraAmountText: moneyPlain(row.moraAmount),
      totalDueText: moneyPlain(total),
      verifyQrDataUrl: verification?.qrDataUrl,
    });

    const savePath = buildNotificationSavePath({
      tenantName: tenant.fullName,
      kind: "mora",
      monthIndex: row.periodMonth - 1,
      year: row.periodYear,
      notificationId,
      locale,
    });

    const result = await printReceiptHtml(html, {
      token,
      save: {
        kind: "notification",
        tenantFolder: savePath.tenantFolder,
        fileBase: savePath.fileBase,
      },
    });
    setBusy(false);

    if (!result.ok) {
      if (result.reason && result.reason !== "Impresión cancelada") {
        toast.error(result.reason);
      }
      return;
    }

    if (!existingNumber) {
      await apiRequest("/api/notifications", {
        method: "POST",
        token,
        body: {
          number: notificationId,
          tenantId: tenant.id,
          kind: "mora",
          issueDate: today,
          periodYear: row.periodYear,
          periodMonth: row.periodMonth,
          currentRentAmount: row.rentAmount,
          newRentAmount: total,
          percent: moraPercent,
          effectiveDate: today,
          contractDate: tenant.rentStartsOn ?? null,
          letterCity: landlord.city,
          filePath: result.savedPath ?? null,
        },
      });
      await reload();
      toast.success(t("pages.mora.issuedToast"));
      return;
    }
    toast.success(t("pages.mora.reprintedToast"));
  }

  async function reprint(n: MoraNotifDto) {
    const tenant = tenantById.get(n.tenantId);
    if (!tenant) return;
    const paymentDay = tenant.paymentDay || 5;
    const dueIso =
      billingMode === "same_month"
        ? dueDateInCalendarMonth(n.periodYear, n.periodMonth - 1, paymentDay)
        : dueDateForPeriod(n.periodYear, n.periodMonth - 1, paymentDay);
    const todayIso = new Date().toISOString().slice(0, 10);
    const dueMs = new Date(`${dueIso}T12:00:00`).getTime();
    const todayMs = new Date(`${todayIso}T12:00:00`).getTime();
    const daysLate = Math.max(0, Math.round((todayMs - dueMs) / 86_400_000));
    const row: MoraEligibleRow = {
      tenantId: tenant.id,
      tenantName: tenant.fullName,
      unit: `${tenant.section}${tenant.apartment}`,
      rentAmount: n.currentRentAmount ?? tenant.rentAmount,
      periodYear: n.periodYear,
      periodMonth: n.periodMonth,
      periodLabel: monthLabel(n.periodYear, n.periodMonth, intlLocale),
      dueIso,
      dueLabel: fmtLocaleDate(dueIso, intlLocale),
      daysLate,
      moraAmount:
        Math.round(
          (((n.currentRentAmount ?? tenant.rentAmount) *
            (n.percent ?? moraPercent)) /
            100) *
            100,
        ) / 100,
    };
    await printMoraLetter(row, n.number);
  }

  async function patchStatus(
    id: string,
    status: "emitida" | "cobrada" | "desestimada",
    adminPassword?: string,
    reason?: string,
  ) {
    if (!token) return;
    await apiRequest(`/api/notifications/${id}/mora-status`, {
      method: "PATCH",
      token,
      body: {
        status,
        adminPassword,
        ...(status === "desestimada" && reason ? { reason } : {}),
      },
    });
    setMoras((prev) =>
      prev.map((m) =>
        m.id === id
          ? {
              ...m,
              status,
              statusChangedByUsername:
                user?.username ?? m.statusChangedByUsername,
              statusChangedAt: new Date().toISOString(),
              statusReason:
                status === "desestimada"
                  ? (reason?.trim() ?? null)
                  : status === "emitida"
                    ? null
                    : m.statusReason,
            }
          : m,
      ),
    );
    void reload().catch((e: Error) => toast.error(e.message));
    toast.success(
      t("pages.mora.statusToast", {
        status:
          status === "emitida"
            ? t("pages.mora.statusEmitida")
            : status === "cobrada"
              ? t("pages.mora.statusCobrada")
              : t("pages.mora.statusDesestimada"),
      }),
    );
  }

  function openAuth(type: "dismiss" | "emit" | "reopen", id: string) {
    setAuthAction({ type, id });
    setAuthTitle(
      type === "dismiss"
        ? t("pages.mora.authDismissTitle")
        : type === "reopen"
          ? t("pages.mora.authReopenTitle")
          : t("pages.mora.authEmitTitle"),
    );
    setAuthPwd("");
    setAuthReason("");
    setAuthBusy(false);
    setAuthOpen(true);
  }

  /**
   * Confirm dismiss / re-emit / reopen with admin password.
   * Reads FormData so browser autofill and Enter submit work even if
   * React controlled state did not receive onChange.
   */
  async function confirmAuth(
    passwordOverride?: string,
    reasonOverride?: string,
  ) {
    if (!authAction || authBusy) return;
    const pwd = (passwordOverride ?? authPwd).trim();
    if (!pwd) {
      toast.error(t("pages.mora.passwordRequired"));
      return;
    }
    const action = authAction;
    const status = action.type === "dismiss" ? "desestimada" : "emitida";
    const reason = (reasonOverride ?? authReason).trim();
    if (action.type === "dismiss" && reason.length < 3) {
      toast.error(t("pages.mora.dismissReasonRequired"));
      return;
    }
    setAuthBusy(true);
    void patchStatus(
      action.id,
      status,
      pwd,
      action.type === "dismiss" ? reason : undefined,
    )
      .then(() => {
        setAuthOpen(false);
        setAuthAction(null);
        setAuthPwd("");
        setAuthReason("");
        if (action.type === "emit") {
          const n = moras.find((m) => m.id === action.id);
          if (n) void reprint({ ...n, status: "emitida" });
        }
      })
      .catch((err: Error) => toast.error(err.message))
      .finally(() => setAuthBusy(false));
  }

  const periodMoras = useMemo(
    () =>
      moras.filter(
        (m) => m.periodYear === period.year && m.periodMonth === period.month,
      ),
    [moras, period],
  );

  const kpis = {
    // Match "Elegibles · generar" rows (incl. desestimada → Emitir).
    elegibles: elegibles.length,
    emitidas: periodMoras.filter((m) => m.status === "emitida").length,
    cobradas: periodMoras.filter((m) => m.status === "cobrada").length,
    desestimadas: periodMoras.filter((m) => m.status === "desestimada").length,
  };

  return (
    <div>
      <PageHeader
        title={t("pages.notifications.title")}
        description={t("pages.notifications.description")}
      />

      <NotificacionesSectionTabs />

      <div className="mb-4">
        <h2 className="font-brand text-2xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
          {t("pages.mora.title")}
        </h2>
        <p className="mt-1 max-w-2xl text-sm text-[var(--muted)]">
          {t("pages.mora.subtitle")}
        </p>
      </div>

      <div className="space-y-6">
        <Panel>
          <PanelHead title={t("pages.mora.configTitle")} />
          <PanelBody className="grid gap-3 sm:grid-cols-[minmax(12rem,1fr)_140px_1fr_auto] sm:items-end">
            <div
              className="grid min-w-0 content-start gap-1.5"
              data-testid="mora-period-meta"
            >
              <span className="field-label min-h-[1.4rem]">
                {t("pages.mora.periodLabel")}
              </span>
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
            <Field label={t("pages.mora.percentLabel")} htmlFor="mora-pct">
              <input
                id="mora-pct"
                type="number"
                min={0}
                max={100}
                step={0.5}
                className={inputClassName()}
                value={pctDraft}
                disabled={!canAdmin}
                onChange={(e) => setPctDraft(e.target.value)}
              />
            </Field>
            {canAdmin ? (
              <Field
                label={t("pages.mora.passwordLabel")}
                htmlFor="mora-pct-pwd"
              >
                <input
                  id="mora-pct-pwd"
                  type="password"
                  className={inputClassName()}
                  value={pctPwd}
                  onChange={(e) => setPctPwd(e.target.value)}
                  placeholder={t("pages.mora.passwordPlaceholder")}
                />
              </Field>
            ) : (
              <p className="text-sm text-[var(--muted)]">
                {t("pages.mora.readOnlyActive", { percent: moraPercent })}
              </p>
            )}
            {canAdmin ? (
              <BtnPrimary
                type="button"
                disabled={busy}
                onClick={() => void savePercent()}
              >
                {t("pages.mora.savePercent")}
              </BtnPrimary>
            ) : null}
          </PanelBody>
        </Panel>

        <div className="grid gap-3 sm:grid-cols-4">
          {(
            [
              [t("pages.mora.kpiEligible"), kpis.elegibles],
              [t("pages.mora.kpiIssued"), kpis.emitidas],
              [t("pages.mora.kpiCollected"), kpis.cobradas],
              [t("pages.mora.kpiDismissed"), kpis.desestimadas],
            ] as const
          ).map(([label, value]) => (
            <div
              key={label}
              className="rounded-2xl border border-[var(--line)] bg-[var(--surface)] px-4 py-3"
            >
              <div className="text-[0.7rem] font-extrabold uppercase tracking-wide text-[var(--muted)]">
                {label}
              </div>
              <div className="font-brand text-3xl font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                {value}
              </div>
            </div>
          ))}
        </div>

        <Panel>
          <PanelHead title={t("pages.mora.queueTitle")} />
          <PanelBody className="overflow-x-auto p-0">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-[var(--green-900)] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--cream-100)] [&_th]:text-[var(--cream-100)]">
                <tr>
                  <th className="px-3 py-2.5">{t("pages.mora.colTenant")}</th>
                  <th className="px-3 py-2.5">{t("pages.mora.colDue")}</th>
                  <th className="px-3 py-2.5">{t("pages.mora.colDaysLate")}</th>
                  <th className="px-3 py-2.5">{t("pages.mora.colMora")}</th>
                  <th className="px-3 py-2.5" />
                </tr>
              </thead>
              <tbody>
                {elegibles.map((row) => (
                  <tr
                    key={`${row.tenantId}-${row.periodYear}-${row.periodMonth}`}
                    className="border-t border-[var(--line)]"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <strong>{row.tenantName}</strong>
                      <span className="text-[var(--muted)]">
                        {" "}
                        · {row.unit} · RD${" "}
                        {row.rentAmount.toLocaleString("es-DO")}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {row.dueLabel}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="inline-flex items-center whitespace-nowrap rounded-full bg-[#b91c1c] px-2.5 py-0.5 text-[0.72rem] font-extrabold text-white">
                        {t("pages.mora.daysLate", { days: row.daysLate })}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      {moraPercent}% · RD${" "}
                      {row.moraAmount.toLocaleString("es-DO")}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      {!row.existingNotificationId ? (
                        <BtnPrimary
                          type="button"
                          disabled={busy}
                          onClick={() => void printMoraLetter(row)}
                        >
                          {t("pages.mora.generate")}
                        </BtnPrimary>
                      ) : row.existingStatus === "desestimada" &&
                        row.existingNotificationId &&
                        canAdmin ? (
                        <BtnPrimary
                          type="button"
                          disabled={busy}
                          onClick={() =>
                            openAuth("emit", row.existingNotificationId!)
                          }
                        >
                          {t("pages.mora.emit")}
                        </BtnPrimary>
                      ) : (
                        <span className="whitespace-nowrap text-xs text-[var(--muted)]">
                          {row.existingStatus === "desestimada"
                            ? t("pages.mora.dismissedUseEmit")
                            : t("pages.mora.alreadyIssued")}
                        </span>
                      )}
                    </td>
                  </tr>
                ))}
                {elegibles.length === 0 ? (
                  <tr>
                    <td
                      colSpan={5}
                      className="px-3 py-6 text-center text-[var(--muted)]"
                    >
                      {t("pages.mora.noEligible")}
                    </td>
                  </tr>
                ) : null}
              </tbody>
            </table>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead title={t("pages.mora.trackTitle")} />
          <PanelBody className="space-y-3">
            <div className="flex flex-wrap gap-2">
              <SearchField
                className="min-w-[200px] flex-1"
                placeholder={t("pages.mora.searchPh")}
                value={q}
                onChange={(e) => {
                  setQ(e.target.value);
                  setPage(1);
                }}
                aria-label={t("common.search")}
              />
              <select
                className={`${inputClassName()} w-[160px]`}
                value={statusFilter}
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="">{t("pages.mora.filterAll")}</option>
                <option value="emitida">{t("pages.mora.statusEmitida")}</option>
                <option value="cobrada">{t("pages.mora.statusCobrada")}</option>
                <option value="desestimada">
                  {t("pages.mora.statusDesestimada")}
                </option>
              </select>
            </div>
            <div className="overflow-x-auto rounded-xl border border-[var(--line)]">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-[var(--green-900)] text-left text-xs font-extrabold uppercase tracking-wide text-[var(--cream-100)] [&_th]:text-[var(--cream-100)]">
                  <tr>
                    <th className="px-3 py-2.5">
                      {t("pages.mora.colRefTenant")}
                    </th>
                    <th className="px-3 py-2.5">{t("pages.mora.colPeriod")}</th>
                    <th className="px-3 py-2.5">{t("pages.mora.colStatus")}</th>
                    <th className="px-3 py-2.5">
                      {t("pages.mora.colReference")}
                    </th>
                    <th className="px-3 py-2.5">{t("common.actions")}</th>
                  </tr>
                </thead>
                <tbody>
                  {pageRows.map((n) => {
                    const tenant = tenantById.get(n.tenantId);
                    let referencia = "—";
                    if (n.status === "emitida") {
                      referencia = t("pages.mora.refPending");
                    }
                    if (n.status === "cobrada") {
                      referencia = n.statusChangedAt
                        ? t("pages.mora.refPaid", {
                            date: fmtLocaleDate(
                              n.statusChangedAt.slice(0, 10),
                              intlLocale,
                            ),
                          })
                        : t("pages.mora.refCollected");
                    }
                    if (n.status === "desestimada") {
                      const who = n.statusChangedByUsername ?? "admin";
                      const when = n.statusChangedAt
                        ? ` · ${fmtLocaleDate(n.statusChangedAt.slice(0, 10), intlLocale)}`
                        : "";
                      const why = n.statusReason?.trim()
                        ? ` · ${n.statusReason.trim()}`
                        : "";
                      referencia = `${t("pages.mora.refDismissed", { user: who })}${when}${why}`;
                    }
                    const status =
                      n.status === "emitida" ||
                      n.status === "cobrada" ||
                      n.status === "desestimada"
                        ? n.status
                        : "emitida";
                    return (
                      <tr key={n.id} className="border-t border-[var(--line)]">
                        <td className="whitespace-nowrap px-3 py-2.5">
                          <strong>{n.number}</strong>
                          <span className="text-[var(--muted)]">
                            {" "}
                            · {tenant?.fullName ?? "—"} · {tenant?.section}
                            {tenant?.apartment}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-3 py-2.5">
                          {monthLabel(n.periodYear, n.periodMonth, intlLocale)}
                        </td>
                        <td className="px-3 py-2.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-[0.72rem] font-extrabold text-white ${
                              status === "emitida"
                                ? "bg-[#b45309]"
                                : status === "cobrada"
                                  ? "bg-[#047857]"
                                  : "bg-[#4b5563]"
                            }`}
                          >
                            {status === "emitida"
                              ? t("pages.mora.statusEmitida")
                              : status === "cobrada"
                                ? t("pages.mora.statusCobrada")
                                : t("pages.mora.statusDesestimada")}
                          </span>
                        </td>
                        <td className="px-3 py-2.5">{referencia}</td>
                        <td className="px-3 py-2.5">
                          {status === "emitida" ? (
                            <RowActionsMenu
                              label={t("common.actions")}
                              items={[
                                {
                                  id: "cobrada",
                                  label: t("pages.mora.markCollected"),
                                  onSelect: () => setCollectConfirmId(n.id),
                                },
                                ...(canAdmin
                                  ? [
                                      {
                                        id: "dismiss",
                                        label: t("pages.mora.dismiss"),
                                        tone: "danger" as const,
                                        onSelect: () =>
                                          openAuth("dismiss", n.id),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          ) : null}
                          {status === "desestimada" && canAdmin ? (
                            <RowActionsMenu
                              label={t("common.actions")}
                              items={[
                                {
                                  id: "emit",
                                  label: t("pages.mora.emit"),
                                  onSelect: () => openAuth("emit", n.id),
                                },
                              ]}
                            />
                          ) : null}
                          {status === "cobrada" ? (
                            <RowActionsMenu
                              label={t("common.actions")}
                              items={[
                                {
                                  id: "reprint",
                                  label: t("pages.mora.reprint"),
                                  onSelect: () => void reprint(n),
                                },
                                ...(canAdmin
                                  ? [
                                      {
                                        id: "reopen",
                                        label: t("pages.mora.reopenCollected"),
                                        onSelect: () =>
                                          openAuth("reopen", n.id),
                                      },
                                    ]
                                  : []),
                              ]}
                            />
                          ) : null}
                          {status === "desestimada" && !canAdmin ? "—" : null}
                        </td>
                      </tr>
                    );
                  })}
                  {pageRows.length === 0 ? (
                    <tr>
                      <td
                        colSpan={5}
                        className="px-3 py-6 text-center text-[var(--muted)]"
                      >
                        {t("pages.mora.emptyTrack")}
                      </td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2 text-sm text-[var(--muted)]">
              <span>
                {t("pages.mora.showing", {
                  range: filteredMoras.length
                    ? `${(page - 1) * PAGE_SIZE + 1}–${Math.min(page * PAGE_SIZE, filteredMoras.length)}`
                    : "0–0",
                  total: filteredMoras.length,
                })}
              </span>
              <div className="flex items-center gap-2">
                <span>{t("pages.mora.perPage")}</span>
                <BtnGhost
                  type="button"
                  disabled={page <= 1}
                  onClick={() => setPage((p) => p - 1)}
                >
                  {t("common.tablePrev")}
                </BtnGhost>
                <span>
                  {page} / {pages}
                </span>
                <BtnGhost
                  type="button"
                  disabled={page >= pages}
                  onClick={() => setPage((p) => p + 1)}
                >
                  {t("common.tableNext")}
                </BtnGhost>
              </div>
            </div>
          </PanelBody>
        </Panel>
      </div>

      <Modal
        open={authOpen}
        onClose={() => {
          if (authBusy) return;
          setAuthOpen(false);
        }}
        title={authTitle}
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            const fd = new FormData(e.currentTarget);
            const fromForm = String(fd.get("adminPassword") ?? "");
            const reasonForm = String(fd.get("dismissReason") ?? "");
            void confirmAuth(fromForm || authPwd, reasonForm || authReason);
          }}
        >
          <p className="mb-3 text-sm text-[var(--muted)]">
            {authAction?.type === "dismiss"
              ? t("pages.mora.authDismissHint")
              : t("pages.mora.authHint")}
          </p>
          {authAction?.type === "dismiss" ? (
            <Field
              label={t("pages.mora.dismissReason")}
              htmlFor="auth-reason"
              className="mb-3"
            >
              <textarea
                id="auth-reason"
                name="dismissReason"
                className={inputClassName()}
                value={authReason}
                onChange={(e) => setAuthReason(e.target.value)}
                disabled={authBusy}
                rows={3}
                maxLength={500}
                placeholder={t("pages.mora.dismissReasonPh")}
                data-testid="mora-auth-reason"
                required
              />
            </Field>
          ) : null}
          <Field label={t("pages.mora.passwordLabel")} htmlFor="auth-pwd">
            <input
              id="auth-pwd"
              name="adminPassword"
              type="password"
              autoComplete="current-password"
              className={inputClassName()}
              value={authPwd}
              onChange={(e) => setAuthPwd(e.target.value)}
              disabled={authBusy}
              data-testid="mora-auth-password"
            />
          </Field>
          <div className="mt-4 flex gap-2">
            <BtnPrimary
              type="submit"
              disabled={authBusy}
              data-testid="mora-auth-confirm"
            >
              {t("pages.mora.confirm")}
            </BtnPrimary>
            <BtnGhost
              type="button"
              disabled={authBusy}
              onClick={() => setAuthOpen(false)}
            >
              {t("common.cancel")}
            </BtnGhost>
          </div>
        </form>
      </Modal>

      <Modal
        open={collectConfirmId != null}
        onClose={() => setCollectConfirmId(null)}
        title={t("pages.mora.confirmCollectedTitle")}
      >
        <p className="mb-3 text-sm text-[var(--muted)]">
          {t("pages.mora.confirmCollectedHint")}
        </p>
        <div className="mt-4 flex gap-2">
          <BtnPrimary
            type="button"
            data-testid="mora-confirm-collected"
            onClick={() => {
              if (!collectConfirmId) return;
              const id = collectConfirmId;
              setCollectConfirmId(null);
              void patchStatus(id, "cobrada").catch((err: Error) =>
                toast.error(err.message),
              );
            }}
          >
            {t("pages.mora.confirmCollected")}
          </BtnPrimary>
          <BtnGhost type="button" onClick={() => setCollectConfirmId(null)}>
            {t("common.cancel")}
          </BtnGhost>
        </div>
      </Modal>
    </div>
  );
}
