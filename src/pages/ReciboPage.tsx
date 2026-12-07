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
              : "No se pudieron cargar los datos del recibo",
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
          toast.info(
            "En el navegador no se guarda en Documentos · usa la app de escritorio",
          );
        }
        if (!result.ok) {
          if (result.reason && result.reason !== "Impresión cancelada") {
            toast.error(result.reason);
          }
          if (result.savedPath) {
            toast.info(`PDF guardado · ${result.savedPath}`);
          }
          return;
        }
        toast.success(
          result.savedPath
            ? `Impresión OK · PDF guardado en Documentos\\Habitare`
            : `Impresión · ${periodText}`,
        );
      })
      .catch((err: Error) => {
        toast.error(err.message || "No se pudo preparar la impresión");
      });
  }

  async function saveReceipt() {
    if (!tenantId || !selected) {
      toast.error("Selecciona un inquilino");
      return;
    }
    if (viewingExistingId) {
      toast.info(
        "Este recibo ya está guardado · usa Nuevo / Limpiar para otro",
      );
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
          ? `Recibo histórico ${saved.number} guardado (${monthNameEs(saved.periodMonth - 1)} ${saved.periodYear})`
          : `Recibo ${saved.number} guardado`,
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
            : "No se pudo guardar el recibo",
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
          title={viewingExistingId ? "Ver recibo" : "Generar recibo"}
          description={
            viewingExistingId
              ? `Recibo guardado ${receiptNumber} · puedes imprimir o crear uno nuevo`
              : "Meses actuales o pasados (hasta 5 años) · elige fechas de período · imprime en cualquier impresora"
          }
          actions={
            <>
              <BtnGhost type="button" onClick={resetForm}>
                Nuevo / Limpiar
              </BtnGhost>
              <BtnPrimary
                type="button"
                disabled={saving || Boolean(viewingExistingId)}
                onClick={() => void saveReceipt()}
              >
                {viewingExistingId
                  ? "Ya guardado"
                  : saving
                    ? "Guardando…"
                    : "Guardar recibo"}
              </BtnPrimary>
              <button
                type="button"
                className="rounded-xl bg-[var(--gold-500)] px-4 py-2.5 text-sm font-bold text-[var(--green-900)] hover:bg-[var(--gold-600)]"
                onClick={printReceipt}
              >
                Imprimir
              </button>
            </>
          }
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.05fr_0.95fr]">
        <Panel className="no-print">
          <PanelHead
            title="Datos del recibo"
            meta={<StatusPill tone="info">Tipo default: Alquiler</StatusPill>}
          />
          <PanelBody className="grid gap-4">
            <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
              <Field label="Tipo de recibo" htmlFor="type">
                <select
                  id="type"
                  className={selectClassName()}
                  value={receiptType}
                  onChange={(e) => setReceiptType(e.target.value)}
                >
                  <option>Alquiler</option>
                  <option>Mantenimiento</option>
                  <option>Servicios</option>
                  <option>Otro</option>
                </select>
              </Field>
              <Field label="Nº recibo (automático)" htmlFor="number">
                <LockedValue id="number">{receiptNumber}</LockedValue>
              </Field>
              <Field label="Fecha emisión" htmlFor="issue">
                <input
                  id="issue"
                  type="date"
                  className={inputClassName()}
                  value={issueDate}
                  onChange={(e) => setIssueDate(e.target.value)}
                />
              </Field>
              <Field label="Ciudad" htmlFor="city">
                <input
                  id="city"
                  className={inputClassName()}
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                />
              </Field>
            </div>

            <FormSection title="Período del recibo">
              <div className="grid grid-cols-1 items-start gap-x-4 gap-y-4 sm:grid-cols-2">
                <Field label="Año" htmlFor="year">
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
                <Field label="Mes" htmlFor="month">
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
                        {monthNameEs(m)}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Fecha inicio período" htmlFor="period-from">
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
                <Field label="Fecha final período" htmlFor="period-to">
                  <input
                    id="period-to"
                    type="date"
                    className={inputClassName()}
                    value={periodTo}
                    min={periodFrom || undefined}
                    onChange={(e) => setPeriodTo(e.target.value)}
                  />
                </Field>
                <Field label="Período pagado" htmlFor="period">
                  <input
                    id="period"
                    className={inputClassName()}
                    value={periodText}
                    readOnly
                  />
                </Field>
              </div>
              <p className="text-xs text-[var(--muted)]">
                Elige año/mes y completa las fechas de inicio y fin del período.
                Meses futuros no están permitidos.
              </p>
              {savePathInfo ? (
                <div className="rounded-xl border border-dashed border-[var(--line)] bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                  <div className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                    Al imprimir se guarda en
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs leading-relaxed">
                    {savePathInfo.fullPath}
                  </code>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Habitare\Inquilino\Mes · secuencia 01… · máx. 5 PDFs por mes
                    (al 06 borra el 01)
                  </p>
                </div>
              ) : null}
            </FormSection>

            <FormSection title="Inquilino e inmueble">
              <Field label="Buscar inquilino / apt" htmlFor="tenant">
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
              <Field label="Dirección del inmueble" htmlFor="address">
                <input
                  id="address"
                  className={inputClassName()}
                  value={address}
                  onChange={(e) => setAddress(e.target.value)}
                />
              </Field>
            </FormSection>

            <FormSection title="Montos">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Pago de alquiler" htmlFor="rent">
                  <MoneyInput id="rent" value={rent} onChange={setRent} />
                </Field>
                <Field label="Mantenimiento" htmlFor="maint">
                  <MoneyInput
                    id="maint"
                    value={maintenance}
                    onChange={setMaintenance}
                  />
                </Field>
              </div>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Servicios / mora" htmlFor="services">
                  <MoneyInput
                    id="services"
                    value={services}
                    onChange={setServices}
                  />
                </Field>
                <Field label="Descuento" htmlFor="discount">
                  <MoneyInput
                    id="discount"
                    value={discount}
                    onChange={setDiscount}
                  />
                </Field>
              </div>
              <Field label="Monto en letras" htmlFor="words">
                <input
                  id="words"
                  className={inputClassName()}
                  value={amountWords}
                  onChange={(e) => setAmountWords(e.target.value)}
                />
              </Field>
            </FormSection>

            <FormSection title="Pago">
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Método" htmlFor="method">
                  <select
                    id="method"
                    className={selectClassName()}
                    value={payMethod}
                    onChange={(e) => setPayMethod(e.target.value)}
                  >
                    <option>Transferencia bancaria</option>
                    <option>Efectivo</option>
                    <option>Cheque</option>
                    <option>Otro</option>
                  </select>
                </Field>
                <Field label="Estado" htmlFor="status">
                  <select
                    id="status"
                    className={selectClassName()}
                    value={payStatus}
                    onChange={(e) => setPayStatus(e.target.value)}
                  >
                    <option>Pagado</option>
                    <option>Parcial</option>
                    <option>Pendiente</option>
                  </select>
                </Field>
              </div>
              <Field label="Banco / referencia" htmlFor="ref">
                <input
                  id="ref"
                  className={inputClassName()}
                  placeholder="Opcional"
                  value={bankRef}
                  onChange={(e) => setBankRef(e.target.value)}
                />
              </Field>
              <Field label="Observaciones" htmlFor="notes">
                <textarea
                  id="notes"
                  rows={2}
                  className={inputClassName()}
                  placeholder="Notas opcionales"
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
                    Incluir firma del inquilino
                  </span>
                  <span className="mt-0.5 block text-[0.78rem] text-[var(--muted)]">
                    Opcional · si lo desmarcas solo sale la firma del arrendador
                  </span>
                </span>
              </label>
            </FormSection>
          </PanelBody>
        </Panel>

        <Panel className="receipt-print-sheet">
          <div className="no-print">
            <PanelHead
              title="Vista previa"
              actions={
                <Link
                  to="/configuracion"
                  className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-xs font-bold"
                >
                  Cambiar logo
                </Link>
              }
            />
          </div>
          <PanelBody className="receipt-print-sheet">
            <article
              className="receipt-preview"
              aria-label="Vista previa del recibo"
            >
              <div className="receipt-preview__head">
                <img
                  src={logoSrc}
                  alt="Logo del negocio"
                  className="receipt-preview__logo"
                />
                <h3 className="receipt-preview__title">
                  RECIBO DE PAGO DE {receiptType.toUpperCase()}
                </h3>
              </div>

              <div className="receipt-preview__meta">
                <div>
                  <strong>No.</strong> {receiptNumber}
                </div>
                <div>
                  <strong>Fecha:</strong>{" "}
                  {issueDate.split("-").reverse().join("/")}
                </div>
              </div>

              <div className="receipt-preview__grid">
                <div className="receipt-preview__box">
                  <strong>Arrendador</strong>
                  {landlord.name}
                  <br />
                  {landlordIdLabel(landlord.idType)}: {landlord.idNumber}
                  <br />
                  Tel: {landlord.phone}
                </div>
                <div className="receipt-preview__box">
                  <strong>Inquilino</strong>
                  {selected?.fullName ?? "—"}
                  <br />
                  Apt {selected?.apartment ?? "—"} · Cédula: N/A
                </div>
              </div>

              <div
                className="receipt-preview__box"
                style={{ marginBottom: "0.55rem" }}
              >
                <strong>Inmueble y período</strong>
                {address}
                <br />
                {periodLine}
              </div>

              <table className="receipt-preview__table">
                <thead>
                  <tr>
                    <th>Concepto</th>
                    <th>Descripción</th>
                    <th>Monto</th>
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
                    <td colSpan={2}>TOTAL RECIBIDO</td>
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
                      Cantidad en letras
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
                        <dt>Método de pago</dt>
                        <dd>{payMethod.trim()}</dd>
                      </div>
                    ) : null}
                    {payStatus.trim() ? (
                      <div>
                        <dt>Estado</dt>
                        <dd>{payStatus.trim()}</dd>
                      </div>
                    ) : null}
                    {bankRef.trim() ? (
                      <div>
                        <dt>Banco / referencia</dt>
                        <dd>{bankRef.trim()}</dd>
                      </div>
                    ) : null}
                    {notes.trim() ? (
                      <div className="receipt-preview__meta-full">
                        <dt>Observaciones</dt>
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
                  Firma del Arrendador
                </div>
                {includeTenantSignature ? (
                  <div>
                    <div className="line" />
                    Firma del Arrendatario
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
