import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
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
import { openSystemPrint } from "../lib/print";
import { apiRequest, ApiError } from "../lib/api";
import {
  landlordIdLabel,
  loadLandlordProfile,
} from "../lib/landlordProfile";
import { formatRd } from "../lib/money";
import {
  availableMonthsForYear,
  availablePeriods,
  availableYears,
  clampPeriod,
  formatPeriodRange,
  monthDateBounds,
} from "../lib/periodRange";
import {
  buildReceiptSavePath,
  isHistoricPeriod,
  monthNameEs,
} from "../lib/receiptPath";
import type { TenantDto } from "../types/tenant";
import logoUrl from "../../design/mocks/logo.png";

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

export function ReciboPage() {
  const { token } = useAuth();
  const toast = useToast();
  const [searchParams] = useSearchParams();
  const [tenants, setTenants] = useState<TenantDto[]>([]);
  const [tenantId, setTenantId] = useState(
    () => searchParams.get("tenantId") ?? "",
  );
  const [year, setYear] = useState(new Date().getFullYear());
  const [monthIndex, setMonthIndex] = useState(new Date().getMonth());
  const initialBounds = monthDateBounds(
    new Date().getFullYear(),
    new Date().getMonth(),
  );
  const [periodFrom, setPeriodFrom] = useState(initialBounds.from);
  const [periodTo, setPeriodTo] = useState(initialBounds.to);
  const [week, setWeek] = useState("2");
  const [receiptType, setReceiptType] = useState("Alquiler");
  const [receiptNumber, setReceiptNumber] = useState("—");
  const [issueDate, setIssueDate] = useState(
    () => new Date().toISOString().slice(0, 10),
  );
  const issueYear = Number(issueDate.slice(0, 4));
  const [city, setCity] = useState(() => loadLandlordProfile().city);
  const [address, setAddress] = useState(
    () => loadLandlordProfile().address,
  );
  const [rent, setRent] = useState("10000");
  const [maintenance, setMaintenance] = useState("0");
  const [services, setServices] = useState("0");
  const [discount, setDiscount] = useState("0");
  const [amountWords, setAmountWords] = useState(
    "Diez mil pesos dominicanos con 00/100",
  );
  const [payMethod, setPayMethod] = useState("Transferencia bancaria");
  const [payStatus, setPayStatus] = useState("Pagado");
  const [bankRef, setBankRef] = useState("");
  const [notes, setNotes] = useState("");
  const [saving, setSaving] = useState(false);
  const [numberTick, setNumberTick] = useState(0);
  const [loading, setLoading] = useState(true);
  const landlord = loadLandlordProfile();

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
        const fromQuery = searchParams.get("tenantId");
        if (fromQuery && data.items.some((t) => t.id === fromQuery)) {
          setTenantId(fromQuery);
        } else if (!tenantId && data.items[0]) {
          setTenantId(data.items[0].id);
        }
      } catch {
        if (!cancelled) toast.error("No se pudieron cargar los inquilinos");
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [token, searchParams, tenantId]);

  useEffect(() => {
    if (searchParams.get("print") !== "1") return;
    const timer = window.setTimeout(() => {
      toast.info("Abriendo impresoras del sistema…");
      void openSystemPrint({ pageSize: "Letter" }).then((result) => {
        if (result.ok) {
          toast.success("Recibo enviado a impresión / PDF");
        } else if (result.reason && result.reason !== "Impresión cancelada") {
          toast.error(result.reason);
        }
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [searchParams, toast]);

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
    if (next.year !== year) setYear(next.year);
    if (next.monthIndex !== monthIndex) setMonthIndex(next.monthIndex);
  }, [periods, year, monthIndex]);

  useEffect(() => {
    const bounds = monthDateBounds(year, monthIndex);
    setPeriodFrom(bounds.from);
    setPeriodTo(bounds.to);
  }, [year, monthIndex]);

  useEffect(() => {
    if (!selected) return;
    setRent(String(selected.rentAmount));
    setAddress(`Apartamento ${selected.apartment}, Calle Penetración No. 65`);
  }, [selected]);

  useEffect(() => {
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
  }, [tenantId, token, issueYear, numberTick]);

  const path = useMemo(() => {
    if (!selected) return null;
    return buildReceiptSavePath({
      tenantName: selected.fullName,
      monthIndex,
      year,
    });
  }, [selected, monthIndex, year]);

  const historic = isHistoricPeriod(monthIndex, year);
  const total =
    Number(rent || 0) +
    Number(maintenance || 0) +
    Number(services || 0) -
    Number(discount || 0);
  const periodText = formatPeriodRange(periodFrom, periodTo);

  function applyMonth(nextYear: number, nextMonthIndex: number) {
    setYear(nextYear);
    setMonthIndex(nextMonthIndex);
    const bounds = monthDateBounds(nextYear, nextMonthIndex);
    setPeriodFrom(bounds.from);
    setPeriodTo(bounds.to);
  }

  function resetForm() {
    setReceiptType("Alquiler");
    setIssueDate(new Date().toISOString().slice(0, 10));
    setWeek("2");
    setMaintenance("0");
    setServices("0");
    setDiscount("0");
    setPayMethod("Transferencia bancaria");
    setPayStatus("Pagado");
    setBankRef("");
    setNotes("");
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
      applyMonth(next.year, next.monthIndex);
    }
    setNumberTick((n) => n + 1);
  }

  function printReceipt() {
    toast.info("Abriendo impresoras del sistema…");
    void openSystemPrint({ pageSize: "Letter" }).then((result) => {
      if (result.ok) {
        toast.success("Recibo enviado a impresión / PDF");
      } else if (result.reason && result.reason !== "Impresión cancelada") {
        toast.error(result.reason);
      }
    });
  }

  async function saveReceipt() {
    if (!tenantId || !selected) {
      toast.error("Selecciona un inquilino");
      return;
    }
    setSaving(true);
    try {
      const saved = await apiRequest<{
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
      toast.success(
        saved.isHistoric
          ? `Recibo histórico ${saved.number} guardado (${monthNameEs(saved.periodMonth - 1)} ${saved.periodYear})`
          : `Recibo ${saved.number} guardado`,
      );
      setNumberTick((n) => n + 1);
    } catch (err) {
      const msg =
        err instanceof ApiError ? err.message : "No se pudo guardar el recibo";
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div>
      <div className="no-print">
        <PageHeader
          title="Generar recibo"
          description="Meses actuales o pasados (hasta 5 años) · elige fechas de período · imprime en cualquier impresora"
          actions={
            <>
              <BtnGhost type="button" onClick={resetForm}>
                Nuevo / Limpiar
              </BtnGhost>
              <BtnPrimary type="button" disabled={saving} onClick={() => void saveReceipt()}>
                {saving ? "Guardando…" : "Guardar recibo"}
              </BtnPrimary>
              <button
                type="button"
                className="rounded-xl bg-[var(--gold-500)] px-4 py-2.5 text-sm font-bold text-[var(--green-900)] hover:bg-[var(--gold-600)]"
                onClick={printReceipt}
              >
                Imprimir / PDF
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
                      applyMonth(nextYear, nextMonth);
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
                      applyMonth(year, Number(e.target.value))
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
                    max={periodTo}
                    onChange={(e) => setPeriodFrom(e.target.value)}
                  />
                </Field>
                <Field label="Fecha final período" htmlFor="period-to">
                  <input
                    id="period-to"
                    type="date"
                    className={inputClassName()}
                    value={periodTo}
                    min={periodFrom}
                    onChange={(e) => setPeriodTo(e.target.value)}
                  />
                </Field>
                <Field label="Semana del mes" htmlFor="week">
                  <select
                    id="week"
                    className={selectClassName()}
                    value={week}
                    onChange={(e) => setWeek(e.target.value)}
                  >
                    {[1, 2, 3, 4, 5].map((w) => (
                      <option key={w} value={String(w)}>
                        Semana {w}
                      </option>
                    ))}
                  </select>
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
                Elige año/mes (incluye meses viejos) o ajusta las fechas de
                inicio y fin. Meses futuros no están permitidos.
              </p>
              {path ? (
                <div className="rounded-xl border border-dashed border-[var(--line)] bg-black/[0.03] p-4 dark:bg-white/[0.04]">
                  <div className="field-label font-brand text-[1.05rem] font-semibold text-[var(--green-900)] dark:text-[var(--cream-100)]">
                    Al imprimir se guarda en
                  </div>
                  <code className="mt-2 block break-all font-mono text-xs leading-relaxed">
                    {path.fullPath}
                  </code>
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
                  <MoneyInput
                    id="rent"
                    value={rent}
                    onChange={setRent}
                  />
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

            <div className="flex items-center justify-between gap-3 rounded-xl border border-[var(--line)] px-4 py-3">
              <div>
                <strong className="field-label block font-brand text-[1.05rem] font-semibold">
                  Recibo histórico / atrasado
                </strong>
                <span className="text-xs text-[var(--muted)]">
                  {historic
                    ? "Activo · período anterior al mes actual (puedes cambiar año/mes)"
                    : "Apagado · mes actual · actívalo para ir al mes anterior"}
                </span>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={historic}
                aria-label="Recibo histórico o atrasado"
                onClick={() => {
                  const now = new Date();
                  if (historic) {
                    applyMonth(now.getFullYear(), now.getMonth());
                    return;
                  }
                  const prev = new Date(now.getFullYear(), now.getMonth() - 1, 1);
                  applyMonth(prev.getFullYear(), prev.getMonth());
                }}
                className={`inline-flex h-7 w-12 items-center rounded-full px-1 transition ${
                  historic
                    ? "bg-[var(--green-700)]"
                    : "bg-black/15 dark:bg-white/20"
                }`}
              >
                <span
                  className={`h-5 w-5 rounded-full bg-white shadow transition ${
                    historic ? "translate-x-5" : ""
                  }`}
                />
              </button>
            </div>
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
            <article className="receipt-preview" aria-label="Vista previa del recibo">
              <div className="receipt-preview__head">
                <img
                  src={logoUrl}
                  alt="Logo"
                  className="receipt-preview__logo"
                />
                <h3 className="receipt-preview__title">
                  RECIBO DE PAGO
                  <br />
                  DE {receiptType.toUpperCase()}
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

              <div className="receipt-preview__box" style={{ marginBottom: "0.95rem" }}>
                <strong>Inmueble y período</strong>
                {address}
                <br />
                {periodText} · {monthNameEs(monthIndex)} · Semana {week}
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
                  <tr>
                    <td>Pago de alquiler</td>
                    <td>
                      Alquiler {monthNameEs(monthIndex).toLowerCase()} {year}
                    </td>
                    <td>
                      <span className="receipt-preview__amount">
                        {formatRd(Number(rent || 0))}
                      </span>
                    </td>
                  </tr>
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
                <p className="receipt-preview__words">
                  <span className="receipt-preview__caption">
                    Cantidad en letras
                  </span>
                  {amountWords}
                </p>
                <dl className="receipt-preview__meta-list">
                  <div>
                    <dt>Método de pago</dt>
                    <dd>{payMethod}</dd>
                  </div>
                  <div>
                    <dt>Estado</dt>
                    <dd>{payStatus}</dd>
                  </div>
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
              </div>

              <div className="receipt-preview__signs">
                <div>
                  <div className="line" />
                  Firma del Arrendador
                </div>
                <div>
                  <div className="line" />
                  Firma del Arrendatario
                </div>
              </div>
            </article>
          </PanelBody>
        </Panel>
      </div>
    </div>
  );
}
