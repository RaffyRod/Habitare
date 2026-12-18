import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { NotificacionesSectionTabs } from "../components/NotificacionesSectionTabs";
import { StatusPill } from "../components/StatusPill";
import {
  BtnPrimary,
  Field,
  FormSection,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  inputClassName,
  selectClassName,
  textareaClassName,
} from "../components/ui";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { apiRequest } from "../lib/api";
import { loadStoredLogoDataUrl } from "../lib/brandingStorage";
import { landlordIdLabel, loadLandlordProfile } from "../lib/landlordProfile";
import { loadBranding } from "../lib/brandingStorage";
import { buildNotificationSavePath } from "../lib/notificationPath";
import { createPrintVerification } from "../lib/documentVerification";
import { buildNotificationPrintHtml } from "../lib/notificationPrintHtml";
import {
  NOTIFICATION_KIND_LABEL,
  createNotificationId,
  type NotificationKind,
} from "../lib/notificationTypes";
import { printReceiptHtml } from "../lib/print";
import { resolveReceiptLogoDataUrl } from "../lib/receiptLogo";
import type { TenantDto } from "../types/tenant";
import defaultLogoUrl from "../../design/mocks/logo.png";

const MONTHS_ES = [
  "enero",
  "febrero",
  "marzo",
  "abril",
  "mayo",
  "junio",
  "julio",
  "agosto",
  "septiembre",
  "octubre",
  "noviembre",
  "diciembre",
] as const;

function isoToday(): string {
  const d = new Date();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
}

function fmtEsDate(iso: string): string {
  if (!iso) return "—";
  const [y, m, d] = iso.split("-").map(Number);
  if (!y || !m || !d) return "—";
  return `${d} de ${MONTHS_ES[m - 1]} de ${y}`;
}

function moneyPlain(n: number): string {
  return n.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function calcNew(current: number, pct: number): number {
  return Math.round(current * (1 + pct / 100) * 100) / 100;
}

function unitLabel(t: TenantDto): string {
  return `Sección ${t.section} · Apto ${t.apartment}`;
}

function unitAddress(t: TenantDto, residentialAddress: string): string {
  return `${residentialAddress}, Moreta Reyes Residencial, Sección ${t.section}, Apto ${t.apartment}`;
}

function toIsoDate(value: string | null | undefined): string {
  if (!value) return "";
  return value.slice(0, 10);
}

type NotificationDto = {
  id: string;
  number: string;
  tenantId: string;
  kind: NotificationKind;
  issueDate: string;
  currentRentAmount: number | null;
  newRentAmount: number | null;
  percent: number | null;
  effectiveDate: string;
  contractDate: string | null;
  letterCity: string | null;
  subject: string | null;
  bodyText: string | null;
  chargeAmount: number | null;
};

const KIND_TABS: Exclude<NotificationKind, "mora">[] = [
  "aumento",
  "desalojo",
  "personalizada",
];

export function NotificacionesPage() {
  const { token, user } = useAuth();
  const { t, locale } = useLocale();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const landlord = loadLandlordProfile();
  const branding = loadBranding();

  const [kind, setKind] = useState<NotificationKind>("aumento");
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [tenantId, setTenantId] = useState("");
  const [notificationId, setNotificationId] = useState(createNotificationId);
  const [includeId, setIncludeId] = useState(false);
  const [city, setCity] = useState(landlord.city);
  const [pct, setPct] = useState(10);
  const [currentRent, setCurrentRent] = useState("");
  const [newRent, setNewRent] = useState("");
  const [autoNew, setAutoNew] = useState(true);
  const [letterDate, setLetterDate] = useState(isoToday());
  const [contractDate, setContractDate] = useState("");
  const [effectiveDate, setEffectiveDate] = useState("2027-01-01");
  const [customSubject, setCustomSubject] = useState(
    "Cobro por daño en la unidad",
  );
  const [customBody, setCustomBody] = useState(
    "Por medio de la presente le notificamos el cargo correspondiente. Le solicitamos coordinar el pago o aclaración dentro de cinco (5) días laborables.",
  );
  const [chargeAmount, setChargeAmount] = useState("4500");
  const [busy, setBusy] = useState(false);
  const [logoSrc, setLogoSrc] = useState(
    () => loadStoredLogoDataUrl() ?? defaultLogoUrl,
  );

  useEffect(() => {
    setLogoSrc(loadStoredLogoDataUrl() ?? defaultLogoUrl);
  }, []);

  useEffect(() => {
    if (!token) return;
    void apiRequest<{ items: TenantDto[] }>("/api/tenants", { token })
      .then((data) => {
        const active = data.items.filter((t) => t.isActive);
        setTenants(active);
        setTenantId((prev) => prev || active[0]?.id || "");
      })
      .catch((err: Error) => toast.error(err.message));
  }, [token, toast]);

  useEffect(() => {
    const id = searchParams.get("notificationId");
    if (!token || !id) return;
    void apiRequest<NotificationDto>(`/api/notifications/${id}`, { token })
      .then((n) => {
        setNotificationId(n.number);
        setKind(n.kind);
        setTenantId(n.tenantId);
        setLetterDate(n.issueDate);
        setEffectiveDate(n.effectiveDate);
        setContractDate(n.contractDate ?? "");
        setCity(n.letterCity || landlord.city);
        setPct(n.percent ?? 10);
        setCurrentRent(
          n.currentRentAmount !== null ? String(n.currentRentAmount) : "",
        );
        setNewRent(n.newRentAmount !== null ? String(n.newRentAmount) : "");
        setCustomSubject(n.subject ?? "");
        setCustomBody(n.bodyText ?? "");
        setChargeAmount(
          n.chargeAmount !== null && n.chargeAmount !== undefined
            ? String(n.chargeAmount)
            : "",
        );
        setAutoNew(false);
        if (searchParams.get("print") === "1") {
          window.setTimeout(() => {
            document.getElementById("n-print-primary")?.click();
          }, 400);
        }
      })
      .catch((err: Error) => toast.error(err.message));
  }, [token, searchParams, landlord.city, toast]);

  const selected = useMemo(
    () => tenants.find((t) => t.id === tenantId) ?? null,
    [tenants, tenantId],
  );

  useEffect(() => {
    if (!selected) return;
    if (searchParams.get("notificationId")) return;
    setCurrentRent(String(selected.rentAmount));
    setContractDate(toIsoDate(selected.rentStartsOn ?? selected.createdAt));
    setAutoNew(true);
    setNewRent(String(calcNew(selected.rentAmount, pct)));
    // Only reseed amounts when the selected tenant changes.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selected?.id]);

  useEffect(() => {
    if (!autoNew) return;
    const cur = Number(currentRent);
    if (!Number.isFinite(cur)) return;
    setNewRent(String(calcNew(cur, pct)));
  }, [pct, currentRent, autoNew]);

  /** Folder/file month-year = fecha de la carta (emisión), not effective date. */
  const issueParts = useMemo(() => {
    const [y, m] = letterDate.split("-").map(Number);
    return {
      year: y || new Date().getFullYear(),
      monthIndex: Number.isFinite(m) ? m - 1 : new Date().getMonth(),
    };
  }, [letterDate]);

  const savePath = useMemo(() => {
    if (!selected) return null;
    return buildNotificationSavePath({
      tenantName: selected.fullName,
      kind,
      year: issueParts.year,
      monthIndex: issueParts.monthIndex,
      notificationId,
      locale,
    });
  }, [selected, issueParts, kind, notificationId, locale]);

  const previewUnit = selected ? unitAddress(selected, landlord.address) : "—";

  async function printAndSave() {
    if (!selected || !savePath) {
      toast.error(t("pages.notifications.noTenant"));
      return;
    }
    const cur = Number(currentRent);
    const nxt = Number(newRent);
    if (
      kind === "aumento" &&
      (!Number.isFinite(cur) || !Number.isFinite(nxt))
    ) {
      toast.error(t("pages.notifications.invalidAmounts"));
      return;
    }
    const subjectTrim = customSubject.trim();
    const bodyTrim = customBody.trim();
    const chargeNum = Number(chargeAmount);
    const chargeOk =
      chargeAmount.trim() === "" ||
      (Number.isFinite(chargeNum) && chargeNum >= 0);
    if (kind === "personalizada") {
      if (!subjectTrim || !bodyTrim) {
        toast.error(t("pages.notifications.customRequired"));
        return;
      }
      if (!chargeOk) {
        toast.error(t("pages.notifications.invalidCharge"));
        return;
      }
    }

    const effDate = kind === "personalizada" ? letterDate : effectiveDate;

    setBusy(true);
    const resolvedLogo = await resolveReceiptLogoDataUrl(logoSrc);
    const idLine = includeId
      ? `${landlordIdLabel(landlord.idType)} No. ${landlord.idNumber}`
      : null;

    const verification = await createPrintVerification(token, user, {
      docKind: "notification",
      docNumber: notificationId,
      companyName: branding.residentialName,
      apartment: selected.apartment
        ? `${selected.section}${selected.apartment}`
        : null,
      amountFormatted:
        kind === "personalizada" &&
        chargeAmount.trim() !== "" &&
        Number.isFinite(chargeNum) &&
        chargeNum > 0
          ? `RD$ ${moneyPlain(chargeNum)}`
          : kind === "aumento"
            ? `RD$ ${moneyPlain(Number.isFinite(nxt) ? nxt : 0)}`
            : null,
      payStatus: NOTIFICATION_KIND_LABEL[kind] ?? kind,
      generatedAt: new Date().toISOString(),
    });
    const html = buildNotificationPrintHtml({
      kind,
      notificationId,
      logoSrc: resolvedLogo,
      siteName: branding.residentialName,
      tagline: branding.tagline,
      landlordName: landlord.name,
      landlordIdLine: idLine,
      landlordAddress: landlord.address,
      landlordPhone: landlord.phone,
      city: city || landlord.city,
      letterDateText: fmtEsDate(letterDate),
      tenantName: selected.fullName,
      unitAddress: previewUnit,
      contractDateText: fmtEsDate(contractDate),
      percent: pct,
      currentAmountText: moneyPlain(Number.isFinite(cur) ? cur : 0),
      newAmountText: moneyPlain(Number.isFinite(nxt) ? nxt : 0),
      effectiveDateText: fmtEsDate(effDate),
      vacateByDateText: fmtEsDate(effectiveDate),
      customSubject: subjectTrim,
      customBody: bodyTrim,
      chargeAmountText:
        kind === "personalizada" &&
        chargeAmount.trim() !== "" &&
        Number.isFinite(chargeNum) &&
        chargeNum > 0
          ? moneyPlain(chargeNum)
          : undefined,
      verifyQrDataUrl: verification?.qrDataUrl,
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

    if (!window.habitare?.printHtml) {
      toast.info(t("pages.notifications.browserNoPdf"));
    }
    if (!result.ok) {
      if (result.reason && result.reason !== "Impresión cancelada") {
        toast.error(result.reason);
      }
      if (result.savedPath) {
        toast.info(t("pages.receipt.pdfSaved", { path: result.savedPath }));
      }
      return;
    }

    const alreadySaved = Boolean(searchParams.get("notificationId"));
    if (token && !alreadySaved) {
      void apiRequest("/api/notifications", {
        method: "POST",
        token,
        body: {
          number: notificationId,
          tenantId: selected.id,
          kind,
          issueDate: letterDate,
          currentRentAmount:
            kind === "personalizada" ? null : Number.isFinite(cur) ? cur : null,
          newRentAmount:
            kind === "personalizada" ? null : Number.isFinite(nxt) ? nxt : null,
          percent: kind === "aumento" ? pct : null,
          effectiveDate: effDate,
          contractDate: contractDate || null,
          letterCity: city || landlord.city,
          subject: kind === "personalizada" ? subjectTrim : null,
          bodyText: kind === "personalizada" ? bodyTrim : null,
          chargeAmount:
            kind === "personalizada" &&
            chargeAmount.trim() !== "" &&
            Number.isFinite(chargeNum)
              ? chargeNum
              : null,
          filePath: result.savedPath ?? null,
        },
      }).catch((err: Error) => {
        toast.error(
          t("pages.notifications.pdfOkHistoryError", { error: err.message }),
        );
      });
    }

    if (!alreadySaved) {
      setNotificationId(createNotificationId());
    }
    toast.success(
      result.savedPath ? t("common.printOkPdfNotifs") : t("common.printOk"),
    );
  }

  return (
    <div>
      <PageHeader
        title={t("pages.notifications.title")}
        description={t("pages.notifications.description")}
        actions={
          <BtnPrimary
            id="n-print-primary"
            type="button"
            disabled={busy || !selected}
            onClick={() => void printAndSave()}
          >
            {busy
              ? t("pages.notifications.printing")
              : t("pages.notifications.print")}
          </BtnPrimary>
        }
      />

      <NotificacionesSectionTabs />

      <div className="grid gap-4 lg:grid-cols-[minmax(300px,1.05fr)_minmax(280px,0.95fr)]">
        <Panel>
          <PanelHead
            title={t("pages.receipt.panelData")}
            meta={
              <StatusPill tone="info">
                {NOTIFICATION_KIND_LABEL[kind]}
              </StatusPill>
            }
          />
          <PanelBody className="grid gap-4">
            <div className="grid gap-2.5">
              <p className="font-brand text-[1.08rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                {t("pages.notifications.fieldKind")}
              </p>
              <div
                className="flex flex-wrap gap-1 rounded-2xl border border-[var(--line)] bg-[color-mix(in_srgb,var(--muted)_10%,transparent)] p-1"
                role="tablist"
                aria-label={t("pages.notifications.fieldKind")}
              >
                {KIND_TABS.map((tab) => {
                  const on = kind === tab;
                  return (
                    <button
                      key={tab}
                      type="button"
                      role="tab"
                      aria-selected={on}
                      className={`rounded-xl px-3.5 py-2.5 text-sm font-extrabold transition-colors ${
                        on
                          ? "bg-[var(--green-700)] text-white shadow-[0_8px_18px_rgba(6,38,28,0.18)]"
                          : "bg-transparent text-[var(--muted)] dark:text-white"
                      }`}
                      onClick={() => {
                        setKind(tab);
                        setNotificationId(createNotificationId());
                      }}
                    >
                      {tab === "aumento"
                        ? t("pages.notifications.tabAumento")
                        : tab === "desalojo"
                          ? t("pages.notifications.tabDesalojo")
                          : t("pages.notifications.tabPersonalizada")}
                    </button>
                  );
                })}
              </div>
              {kind === "personalizada" ? (
                <p className="text-xs text-[var(--muted)]">
                  {t("pages.notifications.customHint")}
                </p>
              ) : null}
            </div>

            <FormSection title={t("pages.notifications.sectionRecipient")}>
              <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                <Field
                  label={t("common.tenant")}
                  htmlFor="n-tenant"
                  className="sm:col-span-2"
                >
                  <select
                    id="n-tenant"
                    className={selectClassName()}
                    value={tenantId}
                    onChange={(e) => {
                      setTenantId(e.target.value);
                      setNotificationId(createNotificationId());
                    }}
                  >
                    {tenants.length === 0 ? (
                      <option value="">
                        {t("pages.notifications.noActiveTenants")}
                      </option>
                    ) : null}
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.fullName} · {t.section}-{t.apartment}
                      </option>
                    ))}
                  </select>
                </Field>

                <Field
                  label={t("pages.notifications.fieldId")}
                  htmlFor="n-id"
                  hint={t("pages.notifications.fieldIdHint")}
                >
                  <input
                    id="n-id"
                    className={inputClassName()}
                    readOnly
                    value={notificationId}
                  />
                </Field>

                <Field
                  label={t("pages.notifications.fieldUnit")}
                  htmlFor="n-unit"
                  hint={t("pages.notifications.syncTenantHint")}
                >
                  <input
                    id="n-unit"
                    className={inputClassName()}
                    readOnly
                    value={selected ? unitLabel(selected) : ""}
                  />
                </Field>

                <Field
                  label={t("pages.notifications.fieldLandlord")}
                  htmlFor="n-landlord"
                  hint={t("pages.notifications.fieldLandlordHint")}
                  className="sm:col-span-2"
                >
                  <input
                    id="n-landlord"
                    className={inputClassName()}
                    readOnly
                    value={landlord.name}
                  />
                </Field>
              </div>
            </FormSection>

            <label className="flex cursor-pointer items-start gap-2.5 text-sm">
              <input
                type="checkbox"
                className="mt-1 h-[18px] w-[18px] accent-[var(--green-700)]"
                checked={includeId}
                onChange={(e) => setIncludeId(e.target.checked)}
              />
              <span>
                <span className="font-semibold">
                  {t("pages.notifications.includeIdLabel")}
                </span>
                <span className="mt-0.5 block text-[0.78rem] text-[var(--muted)]">
                  {t("pages.notifications.includeIdHint")}
                </span>
              </span>
            </label>

            <Field label={t("pages.notifications.fieldCity")} htmlFor="n-city">
              <input
                id="n-city"
                className={inputClassName()}
                value={city}
                onChange={(e) => setCity(e.target.value)}
              />
            </Field>

            {selected ? (
              <div className="grid gap-2 rounded-xl border border-[var(--line)] bg-black/[0.03] p-3 text-sm dark:bg-white/[0.04]">
                <div>
                  <div className="font-brand text-[0.72rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                    {t("pages.notifications.labelPhone")}
                  </div>
                  <div className="font-semibold">{selected.phone || "—"}</div>
                </div>
                <div>
                  <div className="font-brand text-[0.72rem] font-semibold uppercase tracking-wide text-[var(--ink)]">
                    {t("pages.notifications.fieldUnit")}
                  </div>
                  <div className="font-semibold">{unitLabel(selected)}</div>
                </div>
              </div>
            ) : null}

            {kind === "aumento" ? (
              <FormSection title={t("pages.notifications.sectionAdjust")}>
                <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--cream-50)] p-2 text-center dark:bg-black/20">
                    <div className="text-[0.72rem] text-[var(--muted)]">
                      {t("pages.notifications.labelCurrentRent")}
                    </div>
                    <div className="font-brand text-lg font-semibold">
                      {currentRent
                        ? `RD$${moneyPlain(Number(currentRent) || 0)}`
                        : "—"}
                    </div>
                  </div>
                  <div className="grid h-10 w-10 place-items-center rounded-full bg-[var(--green-800)] text-xs font-bold text-[var(--gold-100)]">
                    +{pct}%
                  </div>
                  <div className="rounded-xl border border-[var(--line)] bg-[var(--cream-50)] p-2 text-center dark:bg-black/20">
                    <div className="text-[0.72rem] text-[var(--muted)]">
                      {t("pages.notifications.labelNewRent")}
                    </div>
                    <div className="font-brand text-lg font-semibold text-success">
                      {newRent ? `RD$${moneyPlain(Number(newRent) || 0)}` : "—"}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                  <Field
                    label={t("pages.notifications.fieldAdjustPct")}
                    htmlFor="n-pct"
                    hint={t("pages.notifications.fieldAdjustPctHint")}
                    className="sm:col-span-2"
                  >
                    <div className="grid grid-cols-[1fr_5.5rem] items-center gap-2.5">
                      <input
                        id="n-pct"
                        type="range"
                        className="range-input"
                        min={1}
                        max={20}
                        value={Math.min(20, Math.max(1, Math.round(pct)))}
                        onChange={(e) => {
                          setPct(Number(e.target.value));
                          setAutoNew(true);
                        }}
                      />
                      <input
                        type="number"
                        className={inputClassName()}
                        min={0}
                        max={100}
                        step={0.1}
                        value={pct}
                        onChange={(e) => {
                          const v = Number(e.target.value);
                          setPct(Number.isFinite(v) ? v : 10);
                          setAutoNew(true);
                        }}
                      />
                    </div>
                  </Field>

                  <Field
                    label={t("pages.notifications.labelCurrentRent")}
                    htmlFor="n-cur"
                  >
                    <input
                      id="n-cur"
                      type="number"
                      className={inputClassName()}
                      value={currentRent}
                      onChange={(e) => {
                        setCurrentRent(e.target.value);
                        setAutoNew(true);
                      }}
                    />
                  </Field>

                  <Field
                    label={t("pages.notifications.labelNewRent")}
                    htmlFor="n-new"
                    hint={t("pages.notifications.fieldNewRentHint")}
                  >
                    <input
                      id="n-new"
                      type="number"
                      className={inputClassName()}
                      value={newRent}
                      onChange={(e) => {
                        setNewRent(e.target.value);
                        setAutoNew(false);
                      }}
                    />
                  </Field>
                </div>
              </FormSection>
            ) : null}

            {kind === "desalojo" ? (
              <FormSection title={t("pages.notifications.tabDesalojo")}>
                <p className="rounded-xl border border-dashed border-[var(--line)] bg-[#e7f6ee] px-3 py-2 text-xs text-[var(--green-800)]">
                  {t("pages.notifications.evictionDraftNote")}
                </p>
              </FormSection>
            ) : null}

            {kind === "personalizada" ? (
              <>
                <FormSection title={t("pages.notifications.sectionContent")}>
                  <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4">
                    <Field
                      label={t("pages.notifications.fieldSubject")}
                      htmlFor="n-subject"
                    >
                      <input
                        id="n-subject"
                        className={inputClassName()}
                        value={customSubject}
                        onChange={(e) => setCustomSubject(e.target.value)}
                      />
                    </Field>
                    <Field
                      label={t("pages.notifications.fieldBody")}
                      htmlFor="n-body"
                    >
                      <textarea
                        id="n-body"
                        className={textareaClassName()}
                        value={customBody}
                        onChange={(e) => setCustomBody(e.target.value)}
                      />
                    </Field>
                  </div>
                </FormSection>
                <FormSection title={t("pages.notifications.sectionCharge")}>
                  <Field
                    label={t("pages.notifications.fieldCharge")}
                    htmlFor="n-charge"
                    hint={t("pages.notifications.fieldChargeHint")}
                  >
                    <input
                      id="n-charge"
                      type="number"
                      min={0}
                      step={0.01}
                      className={inputClassName()}
                      value={chargeAmount}
                      onChange={(e) => setChargeAmount(e.target.value)}
                      placeholder="0"
                    />
                  </Field>
                </FormSection>
              </>
            ) : null}

            <FormSection title={t("pages.notifications.sectionDates")}>
              <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                <Field
                  label={t("pages.notifications.fieldLetterDate")}
                  htmlFor="n-letter"
                >
                  <input
                    id="n-letter"
                    type="date"
                    className={inputClassName()}
                    value={letterDate}
                    onChange={(e) => setLetterDate(e.target.value)}
                  />
                </Field>

                {kind !== "personalizada" ? (
                  <Field
                    label={t("pages.notifications.fieldContractDate")}
                    htmlFor="n-contract"
                    hint={t("pages.notifications.fieldContractDateHint")}
                  >
                    <input
                      id="n-contract"
                      type="date"
                      className={inputClassName()}
                      value={contractDate}
                      onChange={(e) => setContractDate(e.target.value)}
                    />
                  </Field>
                ) : null}

                {kind !== "personalizada" ? (
                  <Field
                    label={
                      kind === "desalojo"
                        ? t("pages.notifications.fieldEvictionDate")
                        : t("pages.notifications.fieldEffectiveDate")
                    }
                    htmlFor="n-eff"
                  >
                    <input
                      id="n-eff"
                      type="date"
                      className={inputClassName()}
                      value={effectiveDate}
                      onChange={(e) => setEffectiveDate(e.target.value)}
                    />
                  </Field>
                ) : null}
              </div>
            </FormSection>

            {savePath ? (
              <div className="rounded-xl border border-dashed border-[var(--line)] p-3">
                <div className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                  {t("pages.notifications.savePathTitle")}
                </div>
                <code className="mt-2 block break-all font-mono text-xs leading-relaxed">
                  {savePath.fullPath}
                </code>
                <p className="mt-2 text-xs text-[var(--muted)]">
                  {t("pages.notifications.savePathFileMeta", {
                    filename: savePath.fileName,
                  })}
                </p>
              </div>
            ) : null}

            <p className="rounded-xl bg-[#e7f6ee] px-3 py-2 text-xs text-[var(--green-800)]">
              {t("pages.notifications.signatureHint")}
            </p>

            <BtnPrimary
              type="button"
              disabled={busy || !selected}
              onClick={() => void printAndSave()}
            >
              {t("pages.notifications.printSign")}
            </BtnPrimary>
          </PanelBody>
        </Panel>

        <Panel>
          <PanelHead
            title={t("pages.notifications.preview")}
            meta={
              <span className="text-xs text-[var(--muted)]">
                1 página · justificado
              </span>
            }
          />
          <PanelBody className="bg-[#cfdad3] dark:bg-[#1a2822]">
            <article
              className="mx-auto max-w-[740px] bg-white px-9 py-8 text-[12.2px] leading-[1.62] text-[#141414] shadow-[0_24px_60px_rgba(0,0,0,0.18)]"
              style={{
                fontFamily: '"Times New Roman", Times, serif',
                textAlign: "justify",
              }}
            >
              <header className="mb-3 grid grid-cols-[68px_1fr] items-center gap-3 text-left">
                <img
                  src={logoSrc}
                  alt="Logo"
                  className="h-[68px] w-[68px] rounded-full border border-[var(--line)] object-contain bg-white p-1"
                />
                <div>
                  <p className="font-brand m-0 text-[1.15rem] font-semibold leading-tight">
                    {branding.residentialName}
                  </p>
                  <div className="mt-1 font-brand text-[10.5px] font-semibold uppercase tracking-wide text-[var(--ink)]">
                    {branding.tagline}
                  </div>
                </div>
              </header>

              <h2 className="font-brand mb-3 mt-1 text-center text-[1.1rem] font-semibold leading-tight">
                {kind === "desalojo"
                  ? t("pages.notifications.evictionHeading")
                  : kind === "personalizada"
                    ? t("pages.notifications.customHeading")
                    : `NOTIFICACIÓN FORMAL DE AJUSTE ANUAL DEL ${pct}% DE ALQUILER`}
              </h2>

              <p className="mb-3.5">
                {landlord.name}
                <br />
                {includeId ? (
                  <>
                    {landlordIdLabel(landlord.idType)} No. {landlord.idNumber}
                    <br />
                  </>
                ) : null}
                Domicilio: {landlord.address}
                <br />
                Teléfono: {landlord.phone}
              </p>

              <p className="mb-3.5">
                <strong>ACTO DE NOTIFICACIÓN</strong>
                <br />
                {city || landlord.city}, República Dominicana ·{" "}
                <strong>{fmtEsDate(letterDate)}</strong>
              </p>
              <p className="mb-3.5 text-left text-[11px] text-[#444]">
                <strong>Ref.</strong> {notificationId}
              </p>

              <p className="mb-3.5">
                Señor(a): <strong>{selected?.fullName ?? "—"}</strong>
                <br />
                Domicilio en el inmueble arrendado: {previewUnit}
              </p>

              {kind === "personalizada" ? (
                <>
                  <p className="mb-3.5">
                    <strong>Asunto:</strong>{" "}
                    {customSubject.trim() || "Comunicación oficial"}
                  </p>
                  <p className="mb-3.5">Distinguido(a) señor(a):</p>
                  <p className="mb-3.5 whitespace-pre-wrap">
                    {customBody.trim() || "—"}
                  </p>
                  {chargeAmount.trim() !== "" &&
                  Number(chargeAmount) > 0 &&
                  Number.isFinite(Number(chargeAmount)) ? (
                    <p className="mb-3.5 rounded-lg border border-dashed border-[#cfc6b6] bg-[#fbf8f1] px-3 py-2 text-[11px]">
                      <strong>Monto a cobrar:</strong> RD$
                      {moneyPlain(Number(chargeAmount))}
                    </p>
                  ) : null}
                </>
              ) : kind === "desalojo" ? (
                <>
                  <p className="mb-3">
                    <strong>Asunto:</strong> Petición de desalojo del inmueble
                    arrendado — Plazo de gracia para mudanza
                  </p>
                  <p className="mb-3">Distinguido(a) señor(a):</p>
                  <p className="mb-3">
                    Por medio de la presente, quien suscribe, {landlord.name},
                    en su calidad de propietario(a) y arrendador(a) del inmueble
                    ubicado en {previewUnit}
                    {city || landlord.city
                      ? `, ${city || landlord.city}, República Dominicana`
                      : ""}
                    , le notifica formalmente la petición de desalojo del
                    referido inmueble, en relación con el Contrato de Alquiler
                    suscrito en fecha <strong>{fmtEsDate(contractDate)}</strong>
                    .
                  </p>
                  <p className="mb-3">
                    La presente notificación se realiza de conformidad con lo
                    establecido en el Código Civil de la República Dominicana,
                    particularmente los artículos 1736 y siguientes, la Ley No.
                    4314 de fecha 22 de octubre de 1955, que regula la
                    prestación y el pago de los valores de los alquileres,
                    modificada por la Ley No. 17-88 de fecha 5 de febrero de
                    1988, y demás disposiciones legales vigentes en materia de
                    inquilinato.
                  </p>
                  <p className="mb-3">
                    La fecha del <strong>{fmtEsDate(effectiveDate)}</strong> se
                    otorga como <strong>PLAZO DE GRACIA Y CORTESÍA</strong>, con
                    el único fin de concederle tiempo suficiente para organizar
                    su mudanza de manera ordenada, sin perjuicio de los derechos
                    del arrendador(a).
                  </p>
                  <p className="mb-3">
                    Se le solicita desocupar, desalojar y entregar el inmueble,
                    libre de personas y efectos personales, a más tardar el día{" "}
                    <strong>{fmtEsDate(effectiveDate)}</strong>, en las mismas
                    condiciones en que le fue entregado, salvo el deterioro por
                    uso normal, y con el pago total de las mensualidades
                    adeudadas, servicios y cualquier otra suma pendiente,
                    conforme a la normativa y al contrato aplicable.
                  </p>
                  <p className="mb-3">
                    Se le advierte que, de no producirse la entrega voluntaria
                    en el plazo indicado, el arrendador(a) se verá en la
                    necesidad de iniciar el procedimiento judicial de desalojo
                    por ante el Juzgado de Paz competente, mediante acto de
                    alguacil, conforme a lo establecido en la Ley No. 4314 y el
                    Código de Procedimiento Civil, sin necesidad de ulterior
                    requerimiento.
                  </p>
                  <p className="mb-3">
                    La presente comunicación tiene carácter de puesta en mora y
                    requerimiento formal de entrega, a todos los fines legales
                    correspondientes. Se conserva copia de esta notificación
                    para fines de prueba.
                  </p>
                </>
              ) : (
                <>
                  <p className="mb-3.5">
                    <strong>Asunto:</strong> Notificación de incremento del
                    alquiler en un {pct}%
                  </p>
                  <p className="mb-3.5">Distinguido(a) señor(a):</p>
                  <p className="mb-3.5">
                    Por medio de la presente, quien suscribe, {landlord.name},
                    en su calidad de propietario(a) y arrendador(a) del inmueble
                    ubicado en {previewUnit}, le notifica formalmente que, en
                    virtud del Contrato de Alquiler suscrito entre las partes en
                    fecha <strong>{fmtEsDate(contractDate)}</strong> —el cual
                    contempla el aumento anual del {pct}% del monto de
                    alquiler—, se procederá a realizar dicho ajuste del próximo
                    período anual.
                  </p>
                  <p className="mb-3.5">
                    En consecuencia, el monto del alquiler mensual actualmente
                    pagado, ascendente a RD$
                    <strong>
                      {currentRent ? moneyPlain(Number(currentRent) || 0) : "—"}
                    </strong>
                    , será incrementado en un {pct}% conforme a lo estipulado en
                    el contrato, por lo que el nuevo monto del alquiler mensual
                    será de RD$
                    <strong>
                      {newRent ? moneyPlain(Number(newRent) || 0) : "—"}
                    </strong>
                    , efectivo a partir del día{" "}
                    <strong>{fmtEsDate(effectiveDate)}</strong>.
                  </p>
                  <p className="mb-3.5">
                    La presente notificación se realiza con la debida
                    antelación. Las demás cláusulas, condiciones, obligaciones y
                    derechos del contrato permanecen vigentes e inalterables.
                  </p>
                  <p className="mb-3.5">
                    Este ajuste se fundamenta en la cláusula contractual del
                    aumento anual del {pct}% y en los principios de autonomía de
                    la voluntad, fuerza obligatoria de los contratos y buena fe
                    contractual del derecho dominicano.
                  </p>
                  <p className="mb-3.5">
                    Se agradece tomar las previsiones de pago conforme al nuevo
                    monto; la comunicación se emite bajo principios de equidad,
                    razonabilidad y buena fe contractual.
                  </p>
                </>
              )}

              <div>
                <p className="mb-3.5">
                  Sin otro particular, reitero mis sentimientos de consideración
                  y estima.
                </p>
                <p className="mb-2 text-left">Atentamente,</p>
                <div className="mt-5 w-[230px] text-center">
                  <div className="relative h-14 border-b border-[#222]">
                    <div className="absolute inset-0 grid place-items-center border border-b-0 border-dashed border-[#cfc6b6] rounded-t-lg bg-[repeating-linear-gradient(-45deg,transparent,transparent_6px,rgba(0,0,0,0.025)_6px,rgba(0,0,0,0.025)_12px)] px-2 text-center text-[10.5px] text-[#8a968f] no-print">
                      Espacio en blanco · firmar a mano
                    </div>
                  </div>
                  <div className="mt-2 text-[12px] leading-snug">
                    {landlord.name}
                    <br />
                    {kind === "desalojo"
                      ? "Arrendador(a) / Propietario(a)"
                      : "Arrendador(a)"}
                  </div>
                </div>
              </div>
            </article>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
