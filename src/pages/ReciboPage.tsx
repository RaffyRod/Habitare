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
  textareaClassName,
} from "../components/ui";
import {
  ReceiptConfirmPrintModal,
  type ReceiptCobroConfirm,
} from "../components/ReceiptConfirmPrintModal";
import { StatusPill } from "../components/StatusPill";
import { useAuth } from "../context/AuthContext";
import { canEditExistingData, canManageConfig } from "../lib/auth";
import { useLocale } from "../context/LocaleContext";
import { useToast } from "../context/ToastContext";
import { printReceiptHtml } from "../lib/print";
import { apiRequest, ApiError } from "../lib/api";
import {
  patchTenantRentStartsOn,
  RentStartPatchCancelled,
} from "../lib/tenantRentStart";
import { loadStoredLogoDataUrl } from "../lib/brandingStorage";
import { landlordIdLabel, loadLandlordProfile } from "../lib/landlordProfile";
import { amountToDominicanPesosWords } from "../lib/amountWords";
import { getDefaultBillingPeriod } from "../lib/billingPeriod";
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
import { createPrintVerification } from "../lib/documentVerification";
import {
  buildReceiptLines,
  buildReceiptPrintHtml,
} from "../lib/receiptPrintHtml";
import { buildReceiptSavePath, monthName } from "../lib/receiptPath";
import type { MessageKey } from "../i18n/messages";
import type { TenantDto } from "../types/tenant";
import defaultLogoUrl from "../../design/mocks/logo.png";

type ReceiptClass = "mensualidad" | "deposito";

function toApiReceiptType(
  type: string,
  receiptClass: ReceiptClass = "mensualidad",
): "alquiler" | "mantenimiento" | "servicios" | "otro" | "deposito" {
  if (receiptClass === "deposito") return "deposito";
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
  type: "alquiler" | "mantenimiento" | "servicios" | "otro" | "deposito",
): string {
  if (type === "deposito") return "Deposito";
  if (type === "mantenimiento") return "Mantenimiento";
  if (type === "servicios") return "Servicios";
  if (type === "otro") return "Otro";
  return "Alquiler";
}

const DEFAULT_DEPOSIT_AMOUNT = 10000;
const MAX_DEPOSITS = 12;
const NOTES_MAX_LENGTH = 100;

function statusFromApi(status: "pagado" | "parcial" | "pendiente"): string {
  if (status === "parcial") return "Parcial";
  if (status === "pendiente") return "Pendiente";
  return "Pagado";
}

function tenantRentStartIso(tenant: TenantDto): string {
  return (
    tenant.rentStartsOn ??
    (tenant.createdAt ? tenant.createdAt.slice(0, 10) : "")
  );
}

export function ReciboPage() {
  const { token, user } = useAuth();
  const canOpenConfig = canManageConfig(user);
  const canFixRentStart = canEditExistingData(user);
  const { t, locale } = useLocale();
  const toast = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const receiptIdParam = searchParams.get("receiptId");
  const shouldAutoPrint = searchParams.get("print") === "1";
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [tenantId, setTenantId] = useState(
    () => searchParams.get("tenantId") ?? "",
  );
  const [rentStartDraft, setRentStartDraft] = useState("");
  const [rentStartSaving, setRentStartSaving] = useState(false);
  const [viewingExistingId, setViewingExistingId] = useState<string | null>(
    null,
  );
  const [year, setYear] = useState(() => {
    const qYear = Number(searchParams.get("year"));
    if (Number.isInteger(qYear) && qYear >= 2000 && qYear <= 2100) return qYear;
    return getDefaultBillingPeriod().year;
  });
  const [monthIndex, setMonthIndex] = useState(() => {
    const qMonth = Number(searchParams.get("month"));
    if (Number.isInteger(qMonth) && qMonth >= 1 && qMonth <= 12) {
      return qMonth - 1;
    }
    return getDefaultBillingPeriod().month - 1;
  });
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
  const [partialAmount, setPartialAmount] = useState("");
  const [partialDate, setPartialDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [bankRef, setBankRef] = useState("");
  const [notes, setNotes] = useState("");
  const [includeTenantSignature, setIncludeTenantSignature] = useState(false);
  const [saving, setSaving] = useState(false);
  const [confirmPrintOpen, setConfirmPrintOpen] = useState(false);
  const [confirmPrintBusy, setConfirmPrintBusy] = useState(false);
  const [numberTick, setNumberTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const [logoSrc, setLogoSrc] = useState(
    () => loadStoredLogoDataUrl() ?? defaultLogoUrl,
  );
  const landlord = loadLandlordProfile();

  const [receiptClass, setReceiptClass] = useState<ReceiptClass>("mensualidad");
  const [depositCount, setDepositCount] = useState(1);
  const [depositAmounts, setDepositAmounts] = useState<number[]>([
    DEFAULT_DEPOSIT_AMOUNT,
  ]);
  const [receivedFrom, setReceivedFrom] = useState("");
  const [deliveredTo, setDeliveredTo] = useState(() => landlord.name);
  const isDeposit = receiptClass === "deposito";
  const depositSingular = depositCount === 1;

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
            type:
              "alquiler" | "mantenimiento" | "servicios" | "otro" | "deposito";
            issueDate: string;
            periodYear: number;
            periodMonth: number;
            amount: number;
            status: "pagado" | "parcial" | "pendiente";
            details?: Record<string, unknown> | null;
          }>(`/api/receipts/${receiptIdParam}`, { token });
          if (cancelled) return;
          setViewingExistingId(receipt.id);
          setTenantId(receipt.tenantId);
          setReceiptNumber(receipt.number);
          setReceiptType(typeFromApi(receipt.type));
          setIssueDate(receipt.issueDate);
          setPayStatus(statusFromApi(receipt.status));
          if (receipt.type === "deposito") {
            setReceiptClass("deposito");
            const det = receipt.details ?? {};
            const amounts = Array.isArray(det.amounts)
              ? (det.amounts as number[])
              : [receipt.amount];
            setDepositCount(amounts.length);
            setDepositAmounts(amounts);
            setReceivedFrom(
              typeof det.receivedFrom === "string" ? det.receivedFrom : "",
            );
            setDeliveredTo(
              typeof det.deliveredTo === "string"
                ? det.deliveredTo
                : landlord.name,
            );
            if (typeof det.payMethod === "string") setPayMethod(det.payMethod);
            if (typeof det.bankRef === "string") setBankRef(det.bankRef);
            if (typeof det.notes === "string") {
              setNotes(det.notes.slice(0, NOTES_MAX_LENGTH));
            }
            setRent("0");
          } else {
            setReceiptClass("mensualidad");
            setRent(String(receipt.amount));
            const det = receipt.details ?? {};
            const cobro =
              det.cobro && typeof det.cobro === "object"
                ? (det.cobro as Record<string, unknown>)
                : null;
            if (
              receipt.status === "parcial" &&
              typeof cobro?.partialAmount === "number" &&
              cobro.partialAmount > 0
            ) {
              setPartialAmount(String(cobro.partialAmount));
              if (typeof cobro.partialDate === "string") {
                setPartialDate(cobro.partialDate);
              }
            }
            if (typeof det.payMethod === "string") setPayMethod(det.payMethod);
            if (typeof det.bankRef === "string") setBankRef(det.bankRef);
            if (typeof det.notes === "string") {
              setNotes(det.notes.slice(0, NOTES_MAX_LENGTH));
            }
            if (typeof det.amountWords === "string") {
              setAmountWords(det.amountWords);
            }
          }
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
          const qYear = Number(searchParams.get("year"));
          const qMonth = Number(searchParams.get("month"));
          if (
            Number.isInteger(qYear) &&
            qYear >= 2000 &&
            qYear <= 2100 &&
            Number.isInteger(qMonth) &&
            qMonth >= 1 &&
            qMonth <= 12
          ) {
            applyMonth(qYear, qMonth - 1, true);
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
  const selectedRentStart = selected ? tenantRentStartIso(selected) : "";
  const rentStartDirty =
    Boolean(selected) &&
    Boolean(rentStartDraft) &&
    rentStartDraft !== selectedRentStart;

  useEffect(() => {
    setRentStartDraft(selected ? tenantRentStartIso(selected) : "");
  }, [selected?.id, selected?.rentStartsOn, selected?.createdAt]);

  const periods = useMemo(() => {
    if (!selected) return [];
    return availablePeriods(
      selected.rentStartsOn ?? selected.createdAt,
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
    if (isDeposit) {
      setReceivedFrom(selected.fullName);
    }
  }, [selected, viewingExistingId, isDeposit]);

  const annualOffMonth =
    !isDeposit &&
    selected &&
    selected.rentRecurrence === "annual" &&
    selected.billingMonth != null &&
    selected.billingMonth !== monthIndex + 1;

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
    const pathMonthIndex = isDeposit
      ? Math.max(0, Number(issueDate.slice(5, 7)) - 1)
      : monthIndex;
    const pathYear = isDeposit ? Number(issueDate.slice(0, 4)) || year : year;
    return buildReceiptSavePath({
      tenantName: selected.fullName,
      monthIndex: Number.isFinite(pathMonthIndex) ? pathMonthIndex : monthIndex,
      year: Number.isFinite(pathYear) ? pathYear : year,
      sequence: 1,
      kind: isDeposit ? "deposito" : "mensualidad",
      locale,
    });
  }, [selected, monthIndex, year, isDeposit, issueDate, locale]);

  const depositTotal = depositAmounts.reduce((s, n) => s + n, 0);
  const total = isDeposit
    ? depositTotal
    : Number(rent || 0) +
      Number(maintenance || 0) +
      Number(services || 0) -
      Number(discount || 0);
  const partialPaid = Math.max(0, Number(partialAmount) || 0);
  const isPartialPay =
    !isDeposit &&
    payStatus === "Parcial" &&
    partialPaid > 0 &&
    partialPaid < total;
  const receivedTotal = isPartialPay ? partialPaid : total;
  const remainingBalance = isPartialPay ? Math.max(0, total - partialPaid) : 0;
  const periodText = formatPeriodRange(periodFrom, periodTo);
  const periodLine = `${periodText} · ${monthName(monthIndex, locale)}`;

  useEffect(() => {
    setAmountWords(amountToDominicanPesosWords(receivedTotal));
  }, [receivedTotal]);

  useEffect(() => {
    setDepositAmounts((prev) => {
      const next = prev.slice(0, depositCount);
      while (next.length < depositCount) {
        next.push(DEFAULT_DEPOSIT_AMOUNT);
      }
      return next;
    });
  }, [depositCount]);

  useEffect(() => {
    if (!isDeposit || viewingExistingId) return;
    const next = depositSingular
      ? t("pages.receipt.depositNotesSingular")
      : t("pages.receipt.depositNotesPlural", { count: depositCount });
    setNotes(next.slice(0, NOTES_MAX_LENGTH));
  }, [isDeposit, depositSingular, depositCount, viewingExistingId, t]);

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

  async function saveRentStart() {
    if (!token || !selected || !rentStartDraft || !rentStartDirty) return;
    setRentStartSaving(true);
    try {
      const updated = await patchTenantRentStartsOn(
        token,
        selected.id,
        rentStartDraft,
        {
          confirmPrompt: t("pages.receipt.rentStartsOnConfirmAfterReceipts"),
        },
      );
      setTenants((prev) =>
        prev.map((row) =>
          row.id === selected.id
            ? { ...row, rentStartsOn: updated.rentStartsOn ?? rentStartDraft }
            : row,
        ),
      );
      toast.success(t("pages.receipt.rentStartsOnUpdated"));
    } finally {
      setRentStartSaving(false);
    }
  }

  function resetForm() {
    setViewingExistingId(null);
    setReceiptClass("mensualidad");
    setReceiptType("Alquiler");
    setIssueDate(new Date().toISOString().slice(0, 10));
    setMaintenance("0");
    setServices("0");
    setDiscount("0");
    setPayMethod("Transferencia bancaria");
    setPayStatus("Pagado");
    setPartialAmount("");
    setPartialDate(new Date().toISOString().slice(0, 10));
    setBankRef("");
    setNotes("");
    setPeriodFrom("");
    setPeriodTo("");
    setDepositCount(1);
    setDepositAmounts([DEFAULT_DEPOSIT_AMOUNT]);
    setReceivedFrom(selected?.fullName ?? "");
    setDeliveredTo(landlord.name);
    if (selected) {
      setRent(String(selected.rentAmount));
      const next = clampPeriod(
        availablePeriods(
          selected.rentStartsOn ?? selected.createdAt,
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

  const receiptLines = useMemo(() => {
    if (isDeposit) {
      return depositAmounts.map((amt, i) => ({
        concept: t("pages.receipt.depositValueLabel", { n: i + 1 }),
        description: t("pages.receipt.depositLineLabel"),
        amountFormatted: formatRd(amt),
      }));
    }
    const monthLabel = t(
      `common.month.${monthIndex + 1}` as import("../i18n/messages").MessageKey,
    );
    return buildReceiptLines({
      monthLabel,
      year,
      rent: Number(rent || 0),
      maintenance: Number(maintenance || 0),
      services: Number(services || 0),
      discount: Number(discount || 0),
      formatAmount: formatRd,
      labels: {
        rentConcept: t("pages.receipt.lineRentConcept"),
        rentDesc: t("pages.receipt.lineRentDesc"),
        maintConcept: t("pages.receipt.lineMaintConcept"),
        maintDesc: t("pages.receipt.lineMaintDesc"),
        servicesConcept: t("pages.receipt.lineServicesConcept"),
        servicesDesc: t("pages.receipt.lineServicesDesc"),
        discountConcept: t("pages.receipt.lineDiscountConcept"),
        discountDesc: t("pages.receipt.lineDiscountDesc"),
      },
    });
  }, [
    isDeposit,
    depositAmounts,
    monthIndex,
    year,
    rent,
    maintenance,
    services,
    discount,
    t,
  ]);

  function printReceipt(
    statusOverride?: string,
    moneyOverride?: { received: number; remaining: number },
  ) {
    const statusForPrint = statusOverride ?? payStatus;
    const receivedForPrint = moneyOverride?.received ?? receivedTotal;
    const remainingForPrint = moneyOverride?.remaining ?? remainingBalance;
    const partialForPrint =
      !isDeposit &&
      statusForPrint.toLowerCase() === "parcial" &&
      receivedForPrint > 0 &&
      receivedForPrint < total;
    const wordsForPrint = partialForPrint
      ? amountToDominicanPesosWords(receivedForPrint)
      : amountWords;
    const save = savePathInfo
      ? {
          kind: "receipt" as const,
          tenantFolder: savePathInfo.tenantFolder,
          monthFolder: savePathInfo.monthFolder,
          typeFolder: savePathInfo.typeFolder,
          fileBase: savePathInfo.fileBase,
        }
      : undefined;
    const depositLegalText = isDeposit
      ? depositSingular
        ? t("pages.receipt.depositLegalSingular", {
            from: receivedFrom || selected?.fullName || "—",
            to: deliveredTo || landlord.name,
          })
        : t("pages.receipt.depositLegalPlural", {
            from: receivedFrom || selected?.fullName || "—",
            to: deliveredTo || landlord.name,
            count: depositCount,
          })
      : undefined;

    void (async () => {
      try {
        const logoSrc = await resolveLogoSrc();
        const verification = await createPrintVerification(token, user, {
          docKind: isDeposit ? "deposit" : "receipt",
          docNumber: receiptNumber,
          entityId: viewingExistingId,
          periodLabel: isDeposit ? null : periodText,
          apartment: selected?.apartment ?? null,
          amountFormatted: formatRd(receivedForPrint),
          payStatus: statusForPrint,
          generatedAt: new Date().toISOString(),
        });
        const result = await printReceiptHtml(
          buildReceiptPrintHtml({
            logoSrc,
            receiptType: isDeposit
              ? t("pages.receipt.typeDeposit")
              : receiptType,
            receiptNumber,
            issueDateDisplay: issueDate.split("-").reverse().join("/"),
            landlordName: landlord.name,
            landlordIdLabel: landlordIdLabel(landlord.idType),
            landlordIdNumber: landlord.idNumber,
            landlordPhone: landlord.phone,
            tenantName: receivedFrom || selected?.fullName || "—",
            apartment: selected?.apartment ?? "—",
            address,
            periodLine: isDeposit ? "" : periodLine,
            lines: partialForPrint
              ? [
                  {
                    concept: t("pages.receipt.confirmPartialTitle"),
                    description: t("pages.receipt.lineRentDesc", {
                      month: t(
                        `common.month.${monthIndex + 1}` as import("../i18n/messages").MessageKey,
                      ).toLowerCase(),
                      year,
                    }),
                    amountFormatted: formatRd(receivedForPrint),
                  },
                ]
              : receiptLines,
            totalFormatted: formatRd(receivedForPrint),
            amountWords: wordsForPrint,
            payMethod,
            payStatus: statusForPrint,
            bankRef,
            notes,
            metaLabels: {
              amountWords: t("pages.receipt.metaAmountWords"),
              payMethod: t("pages.receipt.metaPayMethod"),
              status: t("pages.receipt.metaStatus"),
              remaining: t("pages.receipt.metaRemaining"),
              bankRef: t("pages.receipt.metaBankRef"),
              notes: t("pages.receipt.metaNotes"),
              property: t("pages.receipt.metaProperty"),
              propertyPeriod: t("pages.receipt.metaPropertyPeriod"),
              headingPayment: t("pages.receipt.headingPayment"),
            },
            remainingFormatted: partialForPrint
              ? formatRd(remainingForPrint)
              : undefined,
            includeTenantSignature,
            documentKind: isDeposit ? "deposit" : "payment",
            headingOverride: isDeposit
              ? depositSingular
                ? t("pages.receipt.depositTitleSingular")
                : t("pages.receipt.depositTitlePlural")
              : undefined,
            legalText: depositLegalText,
            verifyQrDataUrl: verification?.qrDataUrl,
          }),
          { token, save },
        );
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
      } catch (err) {
        const message =
          err instanceof Error ? err.message : t("common.couldNotPreparePrint");
        toast.error(message || t("common.couldNotPreparePrint"));
      }
    })();
  }

  function requestPrint() {
    if (isDeposit) {
      printReceipt();
      return;
    }
    setConfirmPrintOpen(true);
  }

  type SaveOverrides = {
    status?: "pagado" | "parcial" | "pendiente";
    periodYear?: number;
    periodMonth?: number;
    cobroDetails?: Record<string, unknown>;
  };

  async function saveReceipt(overrides?: SaveOverrides): Promise<boolean> {
    if (!tenantId || !selected) {
      toast.error(t("common.selectTenant"));
      return false;
    }
    if (viewingExistingId) {
      toast.info(t("pages.receipt.toastAlreadySaved"));
      return false;
    }
    setSaving(true);
    try {
      const apiType = toApiReceiptType(receiptType, receiptClass);
      const periodYear =
        overrides?.periodYear ??
        (isDeposit ? Number(issueDate.slice(0, 4)) : year);
      const periodMonth =
        overrides?.periodMonth ??
        (isDeposit ? Number(issueDate.slice(5, 7)) : monthIndex + 1);
      const status = overrides?.status ?? toApiStatus(payStatus);
      let cobroDetails = overrides?.cobroDetails;
      if (!isDeposit && !cobroDetails && status === "parcial") {
        const got = Math.max(0, Number(partialAmount) || 0);
        if (!(got > 0 && got < total)) {
          toast.error(t("pages.receipt.partialAmountRequired"));
          return false;
        }
        cobroDetails = {
          confirmedStatus: "parcial",
          partialAmount: got,
          partialDate,
          remainingAmount: Math.max(0, total - got),
        };
      }
      const body: Record<string, unknown> = {
        tenantId,
        type: apiType,
        issueDate,
        periodYear,
        periodMonth,
        amount: total,
        status,
      };
      if (isDeposit) {
        body.details = {
          kind: "deposito",
          amounts: depositAmounts,
          receivedFrom,
          deliveredTo,
          payMethod,
          bankRef,
          notes,
          amountWords,
          unitLabel: selected ? `${selected.apartment}` : "",
          address,
          city,
        };
      } else if (cobroDetails) {
        body.details = {
          kind: "mensualidad",
          payMethod,
          bankRef,
          notes,
          amountWords,
          cobro: cobroDetails,
        };
      }
      const saved = await apiRequest<{
        id: string;
        number: string;
        isHistoric: boolean;
        periodMonth: number;
        periodYear: number;
      }>("/api/receipts", {
        method: "POST",
        token,
        body,
      });
      setReceiptNumber(saved.number);
      setViewingExistingId(saved.id);
      setPayStatus(statusFromApi(status));
      toast.success(
        saved.isHistoric
          ? t("pages.receipt.savedHistoric", {
              number: saved.number,
              month: monthName(saved.periodMonth - 1, locale),
              year: saved.periodYear,
            })
          : t("pages.receipt.savedOk", { number: saved.number }),
      );
      navigate(`/recibo?receiptId=${saved.id}`, { replace: true });
      setNumberTick((n) => n + 1);
      return true;
    } catch (err) {
      if (err instanceof ApiError && err.code === "CONFLICT") {
        const existingId = err.details?.existingReceiptId;
        toast.error(err.message);
        if (typeof existingId === "string") {
          navigate(`/recibo?receiptId=${existingId}`, { replace: true });
        }
      } else if (
        err instanceof ApiError &&
        err.message === "PARTIAL_AMOUNT_REQUIRED"
      ) {
        toast.error(t("pages.receipt.partialAmountRequired"));
      } else {
        toast.error(
          err instanceof ApiError
            ? err.message
            : t("common.couldNotSaveReceipt"),
        );
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function confirmCobroAndPrint(result: ReceiptCobroConfirm) {
    const displayStatus = statusFromApi(result.status);
    setPayStatus(displayStatus);

    let periodYear = year;
    let periodMonth = monthIndex + 1;
    if (
      result.status === "pendiente" &&
      typeof result.historicYear === "number" &&
      typeof result.historicMonthIndex === "number"
    ) {
      periodYear = result.historicYear;
      periodMonth = result.historicMonthIndex + 1;
      applyMonth(result.historicYear, result.historicMonthIndex, true);
    }

    const cobroDetails: Record<string, unknown> = {
      confirmedStatus: result.status,
    };
    let printMoney: { received: number; remaining: number } | undefined;
    if (result.status === "parcial") {
      const got = Math.max(0, result.partialAmount ?? 0);
      setPartialAmount(String(got));
      if (result.partialDate) setPartialDate(result.partialDate);
      cobroDetails.partialAmount = got;
      cobroDetails.partialDate = result.partialDate;
      cobroDetails.remainingAmount = Math.max(0, total - got);
      printMoney = {
        received: got,
        remaining: Math.max(0, total - got),
      };
    }
    if (result.status === "pendiente") {
      cobroDetails.dueDate = result.dueDate;
    }

    setConfirmPrintBusy(true);
    try {
      if (!viewingExistingId) {
        const ok = await saveReceipt({
          status: result.status,
          periodYear,
          periodMonth,
          cobroDetails,
        });
        if (!ok) return;
      }
      setConfirmPrintOpen(false);
      printReceipt(displayStatus, printMoney);
    } finally {
      setConfirmPrintBusy(false);
    }
  }

  const historicConfirmOptions = useMemo(() => {
    return periods
      .filter((p) => !(p.year === year && p.monthIndex === monthIndex))
      .slice()
      .reverse()
      .slice(0, 12)
      .map((p) => ({
        year: p.year,
        monthIndex: p.monthIndex,
        label: `${monthName(p.monthIndex, locale)} ${p.year}`,
      }));
  }, [periods, year, monthIndex]);

  useEffect(() => {
    if (!shouldAutoPrint || loading || !viewingExistingId) return;
    const timer = window.setTimeout(() => {
      requestPrint();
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
                onClick={requestPrint}
              >
                {t("pages.receipt.print")}
              </button>
            </>
          }
        />
      </div>

      <ReceiptConfirmPrintModal
        open={confirmPrintOpen}
        onClose={() => {
          if (confirmPrintBusy) return;
          setConfirmPrintOpen(false);
        }}
        onConfirm={(result) => {
          void confirmCobroAndPrint(result);
        }}
        tenantLabel={
          selected
            ? `${selected.fullName.split(" ")[0]} · ${selected.apartment}`
            : "—"
        }
        periodLabel={`${monthName(monthIndex, locale).slice(0, 3)} ${year}`}
        totalAmount={total}
        currentYear={year}
        currentMonthIndex={monthIndex}
        historicOptions={historicConfirmOptions}
        busy={confirmPrintBusy}
      />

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
            <div className="grid gap-2.5">
              <p className="font-brand text-[1.08rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                {t("pages.receipt.depositClassLabel")}
              </p>
              <div
                className="grid grid-cols-2 gap-2"
                role="group"
                aria-label={t("pages.receipt.depositClassLabel")}
              >
                {(["mensualidad", "deposito"] as const).map((cls) => {
                  const on = receiptClass === cls;
                  return (
                    <button
                      key={cls}
                      type="button"
                      aria-pressed={on}
                      className={`rounded-xl border px-3 py-2.5 text-sm font-bold transition-colors ${
                        on
                          ? "border-[var(--green-700)] bg-[var(--green-700)] text-white"
                          : "border-[var(--line)] bg-transparent text-[var(--ink)]"
                      }`}
                      onClick={() => setReceiptClass(cls)}
                    >
                      {cls === "mensualidad"
                        ? t("pages.receipt.depositClassMensualidad")
                        : t("pages.receipt.depositClassDeposito")}
                    </button>
                  );
                })}
              </div>
              {isDeposit && (
                <p className="text-xs text-[var(--muted)]">
                  {t("pages.receipt.depositClassHint")}
                </p>
              )}
            </div>

            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
              {!isDeposit && (
                <Field
                  label={t("pages.receipt.fieldReceiptType")}
                  htmlFor="type"
                >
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
              )}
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

            {!isDeposit && (
              <FormSection title={t("pages.receipt.sectionPeriod")}>
                {selected && !viewingExistingId && canFixRentStart ? (
                  <div className="mb-4 grid grid-cols-1 items-end gap-3 sm:grid-cols-[1fr_auto]">
                    <Field
                      label={t("pages.tenants.fieldRentStartsOn")}
                      htmlFor="recibo-rent-start"
                      hint={t("pages.receipt.rentStartsOnHint")}
                    >
                      <input
                        id="recibo-rent-start"
                        type="date"
                        className={inputClassName()}
                        value={rentStartDraft}
                        max={
                          selected.contractExpiresOn ||
                          new Date().toISOString().slice(0, 10)
                        }
                        onChange={(e) => setRentStartDraft(e.target.value)}
                        data-testid="recibo-rent-start"
                      />
                    </Field>
                    <BtnGhost
                      type="button"
                      disabled={!rentStartDirty || rentStartSaving}
                      onClick={() => {
                        void saveRentStart().catch((err: Error) => {
                          if (err instanceof RentStartPatchCancelled) return;
                          toast.error(err.message);
                        });
                      }}
                      data-testid="recibo-rent-start-update"
                    >
                      {rentStartSaving
                        ? t("pages.receipt.rentStartsOnUpdating")
                        : t("pages.receipt.rentStartsOnUpdate")}
                    </BtnGhost>
                  </div>
                ) : null}
                {selected && !viewingExistingId && periods.length === 0 ? (
                  <p
                    className="mb-3 text-xs font-semibold text-[var(--loss)]"
                    role="status"
                    data-testid="recibo-rent-start-empty"
                  >
                    {t("pages.receipt.rentStartsOnEmptyPeriods")}
                  </p>
                ) : null}
                <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                  <Field label={t("common.year")} htmlFor="year">
                    <select
                      id="year"
                      className={selectClassName()}
                      value={year}
                      onChange={(e) => {
                        const nextYear = Number(e.target.value);
                        const allowed = availableMonthsForYear(
                          periods,
                          nextYear,
                        );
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
                {annualOffMonth && selected?.billingMonth != null ? (
                  <p
                    className="text-xs font-semibold text-[var(--loss)]"
                    role="status"
                    data-testid="recibo-annual-off-month"
                  >
                    {t("pages.receipt.annualOffMonthWarn", {
                      month: t(
                        `common.month.${selected.billingMonth}` as import("../i18n/messages").MessageKey,
                      ),
                    })}
                  </p>
                ) : null}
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
            )}

            <FormSection title={t("pages.receipt.sectionTenant")}>
              <Field label={t("pages.receipt.searchTenant")} htmlFor="tenant">
                <select
                  id="tenant"
                  className={selectClassName()}
                  value={tenantId}
                  disabled={loading || tenants.length === 0}
                  onChange={(e) => setTenantId(e.target.value)}
                >
                  {tenants
                    .filter((row) => row.isActive || row.id === tenantId)
                    .map((row) => (
                      <option key={row.id} value={row.id}>
                        {row.fullName} · {row.apartment}
                      </option>
                    ))}
                </select>
              </Field>
              {isDeposit ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={t("pages.receipt.depositReceivedFrom")}
                    htmlFor="received-from"
                  >
                    <input
                      id="received-from"
                      className={inputClassName()}
                      value={receivedFrom}
                      onChange={(e) => setReceivedFrom(e.target.value)}
                    />
                  </Field>
                  <Field
                    label={t("pages.receipt.depositDeliveredTo")}
                    htmlFor="delivered-to"
                  >
                    <input
                      id="delivered-to"
                      className={inputClassName()}
                      value={deliveredTo}
                      onChange={(e) => setDeliveredTo(e.target.value)}
                    />
                  </Field>
                </div>
              ) : null}
              <Field label={t("pages.receipt.fieldAddress")} htmlFor="address">
                <input
                  id="address"
                  className={inputClassName()}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
            </FormSection>

            {isDeposit ? (
              <FormSection title={t("pages.receipt.sectionAmounts")}>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={t("pages.receipt.depositCount")}
                    htmlFor="deposit-count"
                  >
                    <input
                      id="deposit-count"
                      type="number"
                      min={1}
                      max={MAX_DEPOSITS}
                      className={inputClassName()}
                      value={depositCount}
                      onChange={(e) => {
                        const n = Math.min(
                          MAX_DEPOSITS,
                          Math.max(1, Math.floor(Number(e.target.value) || 1)),
                        );
                        setDepositCount(n);
                      }}
                    />
                  </Field>
                  <Field label={t("pages.receipt.depositUnit")} htmlFor="unit">
                    <input
                      id="unit"
                      className={inputClassName()}
                      value={
                        selected
                          ? `${selected.section} · Apt ${selected.apartment}`
                          : ""
                      }
                      readOnly
                    />
                  </Field>
                </div>
                <div className="grid gap-3">
                  <p className="font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                    {depositSingular
                      ? t("pages.receipt.depositValueSingular")
                      : t("pages.receipt.depositValuePlural")}
                  </p>
                  {depositAmounts.map((amt, i) => (
                    <Field
                      key={`dep-${i}`}
                      label={t("pages.receipt.depositValueLabel", {
                        n: i + 1,
                      })}
                      htmlFor={`deposit-amt-${i}`}
                    >
                      <div className="grid grid-cols-[2.25rem_1fr] items-center gap-2.5">
                        <span
                          className="tone-chip tone-chip--gain h-11 w-9 rounded-full text-sm"
                          aria-hidden="true"
                        >
                          {i + 1}
                        </span>
                        <MoneyInput
                          id={`deposit-amt-${i}`}
                          value={amt}
                          onChange={(v) => {
                            const next = [...depositAmounts];
                            next[i] = Number(v) || 0;
                            setDepositAmounts(next);
                          }}
                        />
                      </div>
                    </Field>
                  ))}
                  <div className="flex items-center justify-between gap-3 rounded-xl border border-[color-mix(in_srgb,var(--gold-500)_28%,var(--line))] bg-[linear-gradient(135deg,var(--green-100),color-mix(in_srgb,var(--gold-100)_55%,white))] px-3.5 py-3">
                    <span className="text-sm font-bold text-[var(--muted)]">
                      {t("pages.receipt.depositTotalReceived")}
                    </span>
                    <strong className="font-brand text-xl leading-none text-[var(--green-900)]">
                      {formatRd(depositTotal)}
                    </strong>
                  </div>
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
            ) : (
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
            )}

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
                    onChange={(e) => {
                      const next = e.target.value;
                      setPayStatus(next);
                      if (next === "Parcial" && !(Number(partialAmount) > 0)) {
                        setPartialAmount(
                          String(Math.max(1, Math.round(total / 2))),
                        );
                      }
                    }}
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
              {payStatus === "Parcial" ? (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field
                    label={t("pages.receipt.confirmPartialAmount")}
                    htmlFor="partial-amount"
                  >
                    <MoneyInput
                      id="partial-amount"
                      value={partialAmount}
                      onChange={setPartialAmount}
                    />
                  </Field>
                  <Field
                    label={t("pages.receipt.confirmPartialDate")}
                    htmlFor="partial-date"
                  >
                    <input
                      id="partial-date"
                      type="date"
                      className={inputClassName()}
                      value={partialDate}
                      onChange={(e) => setPartialDate(e.target.value)}
                    />
                  </Field>
                  <p className="sm:col-span-2 text-sm font-semibold text-[var(--muted)]">
                    {Number(partialAmount) >= total
                      ? t("pages.receipt.confirmPartialCoversAll")
                      : t("pages.receipt.confirmPartialLeft", {
                          amount: formatRd(
                            Math.max(0, total - (Number(partialAmount) || 0)),
                          ),
                        })}
                  </p>
                </div>
              ) : null}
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
                hint={`${notes.length}/${NOTES_MAX_LENGTH}`}
              >
                <textarea
                  id="notes"
                  rows={3}
                  maxLength={NOTES_MAX_LENGTH}
                  className={textareaClassName()}
                  placeholder={t("pages.receipt.notesOptional")}
                  value={notes}
                  onChange={(e) =>
                    setNotes(e.target.value.slice(0, NOTES_MAX_LENGTH))
                  }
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
                canOpenConfig ? (
                  <Link
                    to="/configuracion"
                    className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                  >
                    {t("pages.receipt.changeLogo")}
                  </Link>
                ) : null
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
                  {isDeposit
                    ? depositSingular
                      ? t("pages.receipt.depositTitleSingular")
                      : t("pages.receipt.depositTitlePlural")
                    : t("pages.receipt.previewHeading", {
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
                  {receivedFrom || selected?.fullName || "—"}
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
                {!isDeposit ? (
                  <>
                    <br />
                    {periodLine}
                  </>
                ) : null}
              </div>

              {isDeposit ? (
                <p className="mb-2 text-[11px] leading-relaxed">
                  {depositSingular
                    ? t("pages.receipt.depositLegalSingular", {
                        from: receivedFrom || selected?.fullName || "—",
                        to: deliveredTo || landlord.name,
                      })
                    : t("pages.receipt.depositLegalPlural", {
                        from: receivedFrom || selected?.fullName || "—",
                        to: deliveredTo || landlord.name,
                        count: depositCount,
                      })}
                </p>
              ) : null}

              <table className="receipt-preview__table">
                <thead>
                  <tr>
                    <th>{t("pages.receipt.previewConcept")}</th>
                    <th>{t("pages.receipt.previewDesc")}</th>
                    <th>{t("common.amount")}</th>
                  </tr>
                </thead>
                <tbody>
                  {(isPartialPay
                    ? [
                        {
                          concept: t("pages.receipt.confirmPartialTitle"),
                          description: `${t("pages.receipt.typeRent")} ${monthName(monthIndex, locale).toLowerCase()} ${year}`,
                          amountFormatted: formatRd(receivedTotal),
                        },
                      ]
                    : receiptLines
                  ).map((line) => (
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
                        {formatRd(receivedTotal)}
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
                notes.trim() ||
                isPartialPay ? (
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
                    {isPartialPay ? (
                      <div>
                        <dt>{t("pages.receipt.previewPending")}</dt>
                        <dd>{formatRd(remainingBalance)}</dd>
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
