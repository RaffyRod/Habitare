import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import {
  BtnGhost,
  BtnPrimary,
  Field,
  FormSection,
  inputClassName,
  LockedValue,
  MoneyInput,
  PageHeader,
  Panel,
  PanelBody,
  PanelHead,
  selectClassName,
} from "../components/ui";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { printReceiptHtml } from "../lib/print";
import { apiRequest, ApiError } from "../lib/api";
import { loadStoredLogoDataUrl } from "../lib/brandingStorage";
import { landlordIdLabel, loadLandlordProfile } from "../lib/landlordProfile";
import { amountToDominicanPesosWords } from "../lib/amountWords";
import { formatRd } from "../lib/money";
import { resolveReceiptLogoDataUrl } from "../lib/receiptLogo";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
  formatPeriodRange,
  monthDateBounds,
} from "../lib/periodRange";
import {
  buildReceiptLines,
  buildReceiptPrintHtml,
} from "../lib/receiptPrintHtml";
import { buildReceiptSavePath, monthNameEs } from "../lib/receiptPath";
import type { MessageKey } from "../i18n/messages";
import type { TenantDto } from "../types/tenant";
import defaultLogoUrl from "../../design/mocks/logo.png";

function toApiReceiptType(
  type: string,
): "alquiler" | "mantenimiento" | "servicios" | "otro" {
  const key = type.toLowerCase();
  if (key === "mantenimiento") return "mantenimiento";
  if (key === "servicios") return "servicios";
  if (key === "otro") return "otro";
  return "alquiler";
}

function toApiStatus(status: string): "pagado" | "parcial" | "pendiente" {
  const key = status.toLowerCase();
  if (key === "parcial") return "parcial";
  if (key === "pendiente") return "pendiente";
  return "pagado";
}

function typeFromApi(
  type: "alquiler" | "mantenimiento" | "servicios" | "otro",
): string {
  if (type === "mantenimiento") return "Mantenimiento";
  if (type === "servicios") return "Servicios";
  if (type === "otro") return "Otro";
  return "Alquiler";
}

function statusFromApi(status: "pagado" | "parcial" | "pendiente"): string {
  if (status === "parcial") return "Parcial";
  if (status === "pendiente") return "Pendiente";
  return "Pagado";
}

export function ReciboPage() {
  const { token } = useAuth();
  const { t } = useLocale();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const receiptIdParam = searchParams.get("receiptId");
  const shouldAutoPrint = searchParams.get("print") === "1";
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [tenantId, setTenantId] = useState(
    () => searchParams.get("tenantId") ?? "",
  );
  const [viewingExistingId, setViewingExistingId] = useState<string | null>(
    null,
  );
  const [year, setYear] = useState(new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(new Date().getMonth());
  /** Left blank on new receipts so the user picks period dates. */
  const [periodFrom, setPeriodFrom] = useState("");
  const [periodTo, setPeriodTo] = useState("");
  const [receiptType, setReceiptType] = useState("Alquiler");
  const [receiptNumber, setReceiptNumber] = useState("—");
  const [issueDate, setIssueDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const issueYear = Number(issueDate.slice(0, 4));
  const [city, setCity] = useState(() => loadLandlordProfile().city);
  const [address, setAddress] = useState(() => loadLandlordProfile().address);
  const [rent, setRent] = useState("10000");
  const [maintenance, setMaintenance] = useState("0");
  const [services, setServices] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [amountWords, setAmountWords] = useState(() =>
    amountToDominicanPesosWords(10000),
  );
  const [payMethod, setPayMethod] = useState("Transferencia bancaria");
  const [payStatus, setPayStatus] = useState("Pagado");
  const [bankRef, setBankRef] = useState("");
  const [notes, setNotes] = useState("");
  const [includeTenantSignature, setIncludeTenantSignature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [numberTick, setNumberTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [logoSrc, setLogoSrc] = useState(
    () => loadStoredLogoDataUrl() ?? defaultLogoUrl,
  );
  const landlord = loadLandlordProfile();

  useEffect(() => {
    const refreshLogo = () => {
      setLogoSrc(loadStoredLogoDataUrl() ?? defaultLogoUrl);
    };
    refreshLogo();
    window.addEventListener("storage", refreshLogo);
    window.addEventListener("focus", refreshLogo);
    return () => {
      window.removeEventListener("storage", refreshLogo);
      window.removeEventListener("focus", refreshLogo);
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const data = await apiRequest<{ items: TenantDto[] }>("/api/tenants", {
          token,
        });
        if (cancelled) return;
        setTenants(data.items);

        if (receiptIdParam) {
          const receipt = await apiRequest<{
            id: string;
            number: string;
            tenantId: string;
            type: "alquiler" | "mantenimiento" | "servicios" | "otro";
            issueDate: string;
            periodYear: number;
            periodMonth: number;
            amount: number;
            status: "pagado" | "parcial" | "pendiente";
          }>(`/api/receipts/${receiptIdParam}`, { token });
          if (cancelled) return;
          setViewingExistingId(receipt.id);
          setTenantId(receipt.tenantId);
          setReceiptNumber(receipt.number);
          setReceiptType(typeFromApi(receipt.type));
          setIssueDate(receipt.issueDate);
          setPayStatus(statusFromApi(receipt.status));
          setRent(String(receipt.amount));
          setMaintenance("0");
          setServices("0");
          setDiscount("0");
          applyMonth(receipt.periodYear, receipt.periodMonth - 1, true);
          const tenant = data.items.find((t) => t.id === receipt.tenantId);
          if (tenant) {
            setAddress(
              `Apartamento ${tenant.apartment}, Calle Penetración No. 65`,
            );
          }
        } else {
          setViewingExistingId(null);
          const fromQuery = searchParams.get("tenantId");
          if (fromQuery && data.items.some((t) => t.id === fromQuery)) {
            setTenantId(fromQuery);
          } else if (!tenantId && data.items[0]) {
            setTenantId(data.items[0].id);
          }
        }
      } catch (err) {
        if (!cancelled) {
          toast.error(
            err instanceof Error
              ? err.message
              : t("pages.receipt.couldNotLoad"),
          );
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- load on receipt/tenant query change
  }, [token, receiptIdParam]);

  const selected = tenants.find((t) => t.id === tenantId) ?? null;

  const periods = useMemo(() => {
    if (!selected) return [];
    return availablePeriods(
      new Date(selected.createdAt),
      new Date(),
      selected.inactiveFrom,
    );
  }, [selected]);

  const years = useMemo(() => availableYears(periods), [periods]);
  const months = useMemo(
    () => availableMonthsForYear(periods, year),
    [periods, year],
  );

  useEffect(() => {
    if (periods.length === 0) return;
    const next = clampPeriod(periods, year, monthIndex);
    if (next.year !== year || next.monthIndex !== monthIndex) {
      setYear(next.year);
      setMonthIndex(next.monthIndex);
    }
  }, [periods, year, monthIndex]);

  useEffect(() => {
    if (!selected || viewingExistingId) return;
    setRent(String(selected.rentAmount));
    setAddress(`Apartamento ${selected.apartment}, Calle Penetración No. 65`);
  }, [selected, viewingExistingId]);

  useEffect(() => {
    if (viewingExistingId) return;
    if (!tenantId || !token || !Number.isFinite(issueYear)) {
      setReceiptNumber("—");
      return;
    }
    let cancelled = false;
    async function loadNumber() {
      try {
        const data = await apiRequest<{ number: string }>(
          `/api/tenants/${tenantId}/receipts/next-number?year=${issueYear}`,
          { token },
        );
        if (!cancelled) setReceiptNumber(data.number);
      } catch {
        if (!cancelled) setReceiptNumber("—");
      }
    }
    void loadNumber();
    return () => {
      cancelled = true;
    };
  }, [tenantId, token, issueYear, numberTick, viewingExistingId]);

  const savePathInfo = useMemo(() => {
    if (!selected) return null;
    return buildReceiptSavePath({
      tenantName: selected.fullName,
      monthIndex,
      year,
      sequence: 1,
    });
  }, [selected, monthIndex, year]);

  const total =
    Number(rent || 0) +
    Number(maintenance || 0) +
    Number(services || 0) -
    Number(discount || 0);
  const periodText = formatPeriodRange(periodFrom, periodTo);
  const periodLine = `${periodText} · ${monthNameEs(monthIndex)}`;

  useEffect(() => {
    setAmountWords(amountToDominicanPesosWords(total));
  }, [total]);

  function applyMonth(
    nextYear: number,
    nextMonthIndex: number,
    fillDates = false,
  ) {
    setYear(nextYear);
    setMonthIndex(nextMonthIndex);
    if (fillDates) {
      const bounds = monthDateBounds(nextYear, nextMonthIndex);
      setPeriodFrom(bounds.from);
      setPeriodTo(bounds.to);
    }
  }

  function resetForm() {
    setViewingExistingId(null);
    setReceiptType("Alquiler");
    setIssueDate(new Date().toISOString().slice(0, 10));
    setMaintenance("0");
    setServices("0");
    setDiscount("0");
    setPayMethod("Transferencia bancaria");
    setPayStatus("Pagado");
    setBankRef("");
    setNotes("");
    setPeriodFrom("");
    setPeriodTo("");
    if (selected) {
      setRent(String(selected.rentAmount));
      const next = clampPeriod(
        availablePeriods(
          new Date(selected.createdAt),
          new Date(),
          selected.inactiveFrom,
        ),
        new Date().getFullYear(),
        new Date().getMonth(),
      );
      applyMonth(next.year, next.monthIndex, false);
    }
    setNumberTick((n) => n + 1);
    navigate("/recibo", { replace: true });
  }

  async function resolveLogoSrc(): Promise<string> {
    return resolveReceiptLogoDataUrl(logoSrc);
  }

  const receiptLines = useMemo(
    () =>
      buildReceiptLines({
        monthLabel: monthNameEs(monthIndex),
        year,
        rent: Number(rent || 0),
        maintenance: Number(maintenance || 0),
        services: Number(services || 0),
        discount: Number(discount || 0),
        formatAmount: formatRd,
      }),
    [monthIndex, year, rent, maintenance, services, discount],
  );

  function printReceipt() {
    const save = savePathInfo
      ? {
          kind: "receipt" as const,
          tenantFolder: savePathInfo.tenantFolder,
          monthFolder: savePathInfo.monthFolder,
          fileBase: savePathInfo.fileBase,
        }
      : undefined;
    void resolveLogoSrc()
      .then((logoSrc) =>
        printReceiptHtml(
          buildReceiptPrintHtml({
            logoSrc,
            receiptType,
            receiptNumber,
            issueDateDisplay: issueDate.split("-").reverse().join("/"),
            landlordName: landlord.name,
            landlordIdLabel: landlordIdLabel(landlord.idType),
            landlordIdNumber: landlord.idNumber,
            landlordPhone: landlord.phone,
            tenantName: selected?.fullName ?? "—",
            apartment: selected?.apartment ?? "—",
            address,
            periodLine,
            lines: receiptLines,
            totalFormatted: formatRd(total),
            amountWords,
            payMethod,
            payStatus,
            bankRef,
            notes,
            includeTenantSignature,
          }),
          { token, save },
        ),
      )
      .then((result) => {
        if (!window.habitare?.printHtml) {
          toast.info(t("pages.receipt.browserNoPdf"));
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
        toast.success(
          result.savedPath
            ? t("common.printOkPdfDocs")
            : t("pages.receipt.printPeriod", { period: periodText }),
        );
      })
      .catch((err: Error) => {
        toast.error(err.message || t("common.couldNotPreparePrint"));
      });
  }

  async function saveReceipt() {
    if (!tenantId || !selected) {
      toast.error(t("common.selectTenant"));
      return;
    }
    if (viewingExistingId) {
      toast.info(t("pages.receipt.toastAlreadySaved"));
      return;
    }
    setSaving(true);
    try {
      const saved = await apiRequest<{
        id: string;
        number: string;
        isHistoric: boolean;
        periodMonth: number;
        periodYear: number;
      }>("/api/receipts", {
        method: "POST",
        token,
        body: {
          tenantId,
          type: toApiReceiptType(receiptType),
          issueDate,
          periodYear: year,
          periodMonth: monthIndex + 1,
          amount: total,
          status: toApiStatus(payStatus),
        },
      });
      setReceiptNumber(saved.number);
      setViewingExistingId(saved.id);
      toast.success(
        saved.isHistoric
          ? t("pages.receipt.savedHistoric", {
              number: saved.number,
              month: monthNameEs(saved.periodMonth - 1),
              year: saved.periodYear,
            })
          : t("pages.receipt.savedOk", { number: saved.number }),
      );
      navigate(`/recibo?receiptId=${saved.id}`, { replace: true });
      setNumberTick((n) => n + 1);
    } catch (err) {
      if (err instanceof ApiError && err.code === "CONFLICT") {
        const existingId = err.details?.existingReceiptId;
        toast.error(err.message);
        if (typeof existingId === "string") {
          navigate(`/recibo?receiptId=${existingId}`, { replace: true });
        }
      } else {
        toast.error(
          err instanceof ApiError
            ? err.message
            : t("common.couldNotSaveReceipt"),
        );
      }
    } finally {
      setSaving(false);
    }
  }

  useEffect(() => {
    if (!shouldAutoPrint || loading || !viewingExistingId) return;
    const timer = window.setTimeout(() => {
      printReceipt();
    }, 400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- print once after load
  }, [shouldAutoPrint, loading, viewingExistingId]);

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title={
            viewingExistingId
              ? t("pages.receipt.titleView")
              : t("pages.receipt.titleNew")
          }
          description={
            viewingExistingId
              ? t("pages.receipt.descView", { number: receiptNumber })
              : t("pages.receipt.descNew")
          }
          actions={
            <>
              <BtnGhost type="button" onClick={resetForm}>
                {t("pages.receipt.newClear")}
              </BtnGhost>
              <BtnPrimary
                type="button"
                disabled={saving || Boolean(viewingExistingId)}
                onClick={() => void saveReceipt()}
              >
                {viewingExistingId
                  ? t("pages.receipt.saved")
                  : saving
                    ? t("pages.receipt.saving")
                    : t("pages.receipt.save")}
              </BtnPrimary>
              <button
                type="button"
                className="rounded-xl bg-[var(--gold-500)] px-4 py-2.5 text-sm font-bold text-[var(--green-900)] hover:bg-[var(--gold-600)]"
                onClick={printReceipt}
              >
                {t("pages.receipt.print")}
              </button>
            </>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Panel className="no-print">
          <PanelHead
            title={t("pages.receipt.panelData")}
            meta={
              <StatusPill tone="info">
                {t("pages.receipt.typeDefault")}
              </StatusPill>
            }
          />
          <PanelBody className="grid gap-4">
            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
              <Field label={t("pages.receipt.fieldReceiptType")} htmlFor="type">
                <select
                  id="type"
                  className={selectClassName()}
                  value={receiptType}
                  onChange={(e) => setReceiptType(e.target.value)}
                >
                  <option value="Alquiler">
                    {t("pages.receipt.typeRent")}
                  </option>
                  <option value="Mantenimiento">
                    {t("pages.receipt.typeMaint")}
                  </option>
                  <option value="Servicios">
                    {t("pages.receipt.typeServices")}
                  </option>
                  <option value="Otro">{t("pages.receipt.typeOther")}</option>
                </select>
              </Field>
              <Field
                label={t("pages.receipt.fieldReceiptNum")}
                htmlFor="number"
              >
                <LockedValue id="number">{receiptNumber}</LockedValue>
              </Field>
              <Field label={t("common.issueDate")} htmlFor="issue">
                <input
                  id="issue"
                  type="date"
                  className={inputClassName()}
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                />
              </Field>
              <Field label={t("common.city")} htmlFor="city">
                <input
                  id="city"
                  className={inputClassName()}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </Field>
            </div>

            <FormSection title={t("pages.receipt.sectionPeriod")}>
              <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                <Field label={t("common.year")} htmlFor="year">
                  <select
                    id="year"
                    className={selectClassName()}
                    value={year}
                    onChange={(e) => {
                      const nextYear = Number(e.target.value);
                      const allowed = availableMonthsForYear(periods, nextYear);
                      const nextMonth = allowed.includes(monthIndex)
                        ? monthIndex
                        : (allowed[allowed.length - 1] ?? monthIndex);
                      applyMonth(nextYear, nextMonth, false);
                    }}
                    disabled={years.length === 0}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label={t("common.month")} htmlFor="month">
                  <select
                    id="month"
                    className={selectClassName()}
                    value={monthIndex}
                    onChange={(e) =>
                      applyMonth(year, Number(e.target.value), false)
                    }
                    disabled={months.length === 0}
                  >
                    {months.map((m) => (
                      <option key={m} value={m}>
                        {t(`common.month.${m + 1}` as MessageKey)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field
                  label={t("pages.receipt.fieldPeriodFrom")}
                  htmlFor="period-from"
                >
                  <input
                    id="period-from"
                    type="date"
                    className={inputClassName()}
                    value={periodFrom}
                    max={periodTo || undefined}
                    onChange={(e) => {
                      const next = e.target.value;
                      setPeriodFrom(next);
                      const [y, m] = next.split("-").map(Number);
                      if (Number.isFinite(y) && Number.isFinite(m)) {
                        setYear(y);
                        setMonthIndex(m - 1);
                      }
                    }}
                  />
                </Field>
                <Field
                  label={t("pages.receipt.fieldPeriodTo")}
                  htmlFor="period-to"
                >
                  <input
                    id="period-to"
                    type="date"
                    className={inputClassName()}
                    value={periodTo}
                    min={periodFrom || undefined}
                    onChange={(e) => setPeriodTo(e.target.value)}
                  />
                </Field>
                <Field
                  label={t("pages.receipt.fieldPeriodPaid")}
                  htmlFor="period"
                >
                  <input
                    id="period"
                    className={inputClassName()}
                    value={periodText}
                    readOnly
                  />
                </Field>
              </div>
              <p className="text-xs text-[var(--muted)]">
                {t("pages.receipt.periodHint")}
              </p>
              {savePathInfo ? (
                <div className="rounded-xl border border-dashed border-[var(--line)] bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                  <div className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                    {t("pages.notifications.savePathTitle")}
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs leading-relaxed">
                    {savePathInfo.fullPath}
                  </code>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    {t("pages.receipt.savePathHint")}
                  </p>
                </div>
              ) : null}
            </FormSection>

            <FormSection title={t("pages.receipt.sectionTenant")}>
              <Field label={t("pages.receipt.searchTenant")} htmlFor="tenant">
                <select
                  id="tenant"
                  className={selectClassName()}
                  value={tenantId}
                  disabled={loading || tenants.length === 0}
                  onChange={(e) => setTenantId(e.target.value)}
                >
                  {tenants.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName} · {t.apartment}
                    </option>
                  ))}
                </select>
              </Field>
              <Field label={t("pages.receipt.fieldAddress")} htmlFor="address">
                <input
                  id="address"
                  className={inputClassName()}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
            </FormSection>

            <FormSection title={t("pages.receipt.sectionAmounts")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t("pages.receipt.fieldRentPayment")}
                  htmlFor="rent"
                >
                  <MoneyInput id="rent" value={rent} onChange={setRent} />
                </Field>
                <Field label={t("pages.receipt.typeMaint")} htmlFor="maint">
                  <MoneyInput
                    id="maint"
                    value={maintenance}
                    onChange={setMaintenance}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field
                  label={t("pages.receipt.fieldServicesLate")}
                  htmlFor="services"
                >
                  <MoneyInput
                    id="services"
                    value={services}
                    onChange={setServices}
                  />
                </Field>
                <Field
                  label={t("pages.receipt.fieldDiscount")}
                  htmlFor="discount"
                >
                  <MoneyInput
                    id="discount"
                    value={discount}
                    onChange={setDiscount}
                  />
                </Field>
              </div>
              <Field
                label={t("pages.receipt.fieldAmountWords")}
                htmlFor="words"
              >
                <input
                  id="words"
                  className={inputClassName()}
                  value={amountWords}
                  onChange={(e) => setAmountWords(e.target.value)}
                />
              </Field>
            </FormSection>

            <FormSection title={t("pages.receipt.sectionPayment")}>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label={t("pages.receipt.fieldMethod")} htmlFor="method">
                  <select
                    id="method"
                    className={selectClassName()}
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  >
                    <option value="Transferencia bancaria">
                      {t("pages.receipt.methodTransfer")}
                    </option>
                    <option value="Efectivo">
                      {t("pages.receipt.methodCash")}
                    </option>
                    <option value="Cheque">
                      {t("pages.receipt.methodCheck")}
                    </option>
                    <option value="Otro">
                      {t("pages.receipt.methodOther")}
                    </option>
                  </select>
                </Field>
                <Field label={t("common.status")} htmlFor="status">
                  <select
                    id="status"
                    className={selectClassName()}
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value)}
                  >
                    <option value="Pagado">
                      {t("pages.receipt.statusPaid")}
                    </option>
                    <option value="Parcial">
                      {t("pages.receipt.statusPartial")}
                    </option>
                    <option value="Pendiente">
                      {t("pages.receipt.statusPending")}
                    </option>
                  </select>
                </Field>
              </div>
              <Field label={t("pages.receipt.fieldBankRef")} htmlFor="ref">
                <input
                  id="ref"
                  className={inputClassName()}
                  placeholder={t("common.optional")}
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                />
              </Field>
              <Field
                label={t("pages.receipt.fieldObservations")}
                htmlFor="notes"
              >
                <textarea
                  id="notes"
                  rows={2}
                  className={inputClassName()}
                  placeholder={t("pages.receipt.notesOptional")}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </Field>
              <label className="flex cursor-pointer items-start gap-2.5 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-[18px] w-[18px] accent-[var(--green-700)]"
                  checked={includeTenantSignature}
                  onChange={(e) => setIncludeTenantSignature(e.target.checked)}
                />
                <span>
                  <span className="font-semibold">
                    {t("pages.receipt.includeTenantSig")}
                  </span>
                  <span className="mt-0.5 block text-[0.78rem] text-[var(--muted)]">
                    {t("pages.receipt.signatureOptHint")}
                  </span>
                </span>
              </label>
            </FormSection>
          </PanelBody>
        </Panel>

        <Panel className="receipt-print-sheet">
          <div className="no-print">
            <PanelHead
              title={t("pages.receipt.panelPreview")}
              actions={
                <Link
                  to="/configuracion"
                  className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                >
                  {t("pages.receipt.changeLogo")}
                </Link>
              }
            />
          </div>
          <PanelBody className="receipt-print-sheet">
            <article
              className="receipt-preview"
              aria-label={t("pages.receipt.previewAria")}
            >
              <div className="receipt-preview__head">
                <img
                  src={logoSrc}
                  alt={t("pages.receipt.logoAlt")}
                  className="receipt-preview__logo"
                />
                <h3 className="receipt-preview__title">
                  {t("pages.receipt.previewHeading", {
                    type: receiptType.toUpperCase(),
                  })}
                </h3>
              </div>

              <div className="receipt-preview__meta">
                <div>
                  <strong>{t("pages.receipt.previewNo")}</strong>{" "}
                  {receiptNumber}
                </div>
                <div>
                  <strong>{t("pages.receipt.previewDateLabel")}</strong>{" "}
                  {issueDate.split("-").reverse().join("/")}
                </div>
              </div>

              <div className="receipt-preview__grid">
                <div className="receipt-preview__box">
                  <strong>{t("common.landlord")}</strong>
                  {landlord.name}
                  <br />
                  {landlord.idType === "rnc"
                    ? t("config.landlordRnc")
                    : t("config.landlordCedula")}
                  : {landlord.idNumber}
                  <br />
                  {t("pages.receipt.previewTel")} {landlord.phone}
                </div>
                <div className="receipt-preview__box">
                  <strong>{t("common.tenant")}</strong>
                  {selected?.fullName ?? "—"}
                  <br />
                  {t("pages.receipt.previewAptId", {
                    apt: selected?.apartment ?? "—",
                  })}
                </div>
              </div>

              <div
                className="receipt-preview__box"
                style={{ marginBottom: "0.55rem" }}
              >
                <strong>{t("pages.receipt.previewProperty")}</strong>
                {address}
                <br />
                {periodLine}
              </div>

              <table className="receipt-preview__table">
                <thead>
                  <tr>
                    <th>{t("pages.receipt.previewConcept")}</th>
                    <th>{t("pages.receipt.previewDesc")}</th>
                    <th>{t("common.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {receiptLines.map((line) => (
                    <tr key={`${line.concept}-${line.description}`}>
                      <td>{line.concept}</td>
                      <td>{line.description}</td>
                      <td>
                        <span className="receipt-preview__amount">
                          {line.amountFormatted}
                        </span>
                      </td>
                    </tr>
                  ))}
                  <tr className="total-row">
                    <td colSpan={2}>{t("pages.receipt.previewTotal")}</td>
                    <td>
                      <span className="receipt-preview__amount">
                        {formatRd(total)}
                      </span>
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="receipt-preview__footer">
                {amountWords.trim() ? (
                  <p className="receipt-preview__words">
                    <span className="receipt-preview__caption">
                      {t("pages.receipt.previewAmountWords")}
                    </span>
                    {amountWords.trim()}
                  </p>
                ) : null}
                {payMethod.trim() ||
                payStatus.trim() ||
                bankRef.trim() ||
                notes.trim() ? (
                  <dl className="receipt-preview__meta-list">
                    {payMethod.trim() ? (
                      <div>
                        <dt>{t("pages.receipt.previewPayMethod")}</dt>
                        <dd>{payMethod.trim()}</dd>
                      </div>
                    ) : null}
                    {payStatus.trim() ? (
                      <div>
                        <dt>{t("common.status")}</dt>
                        <dd>{payStatus.trim()}</dd>
                      </div>
                    ) : null}
                    {bankRef.trim() ? (
                      <div>
                        <dt>{t("pages.receipt.fieldBankRef")}</dt>
                        <dd>{bankRef.trim()}</dd>
                      </div>
                    ) : null}
                    {notes.trim() ? (
                      <div className="receipt-preview__meta-full">
                        <dt>{t("pages.receipt.fieldObservations")}</dt>
                        <dd>{notes.trim()}</dd>
                      </div>
                    ) : null}
                  </dl>
                ) : null}
              </div>

              <div
                className={`receipt-preview__signs${
                  includeTenantSignature
                    ? ""
                    : " receipt-preview__signs--single"
                }`}
              >
                <div>
                  <div className="line" />
                  {t("pages.receipt.signLandlord")}
                </div>
                {includeTenantSignature ? (
                  <div>
                    <div className="line" />
                    {t("pages.receipt.signTenant")}
                  </div>
                ) : null}
              </div>
            </article>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
