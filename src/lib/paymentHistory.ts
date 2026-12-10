import { formatRd, formatRdPlain } from "./money";
import { monthNameEs } from "./receiptPath";

export type ReceiptLike = {
  id: string;
  tenantId: string;
  type: string;
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: "pagado" | "parcial" | "pendiente" | "anulado";
  details?: Record<string, unknown> | null;
};

/**
 * Amount to show for a receipt row: partial paid when status is parcial and
 * details carry partialAmount; otherwise the stored amount (incl. historic).
 */
export function readPartialPaidAmount(receipt: ReceiptLike): number {
  const details = receipt.details;
  if (details && typeof details === "object") {
    const cobro =
      details.cobro && typeof details.cobro === "object"
        ? (details.cobro as Record<string, unknown>)
        : null;
    if (typeof cobro?.partialAmount === "number" && cobro.partialAmount > 0) {
      return Math.min(cobro.partialAmount, Math.max(0, receipt.amount));
    }
    if (
      typeof details.partialAmount === "number" &&
      details.partialAmount > 0
    ) {
      return Math.min(details.partialAmount, Math.max(0, receipt.amount));
    }
  }
  return receipt.amount;
}

/**
 * Listed amount for Historial / tables (parcial → abono when known).
 */
export function receiptListedAmount(receipt: ReceiptLike): number {
  if (receipt.status === "parcial") return readPartialPaidAmount(receipt);
  return receipt.amount;
}

export type TenantLike = {
  id: string;
  rentAmount: number;
  paymentDay: number;
  createdAt: string;
  inactiveFrom?: string | null;
};

export type PaymentHistoryRow = {
  periodKey: string;
  periodLabel: string;
  monthIndex: number;
  year: number;
  due: string;
  paid: string;
  amount: string;
  amountValue: number;
  balance: string;
  balanceValue: number;
  status: "Pendiente" | "A tiempo" | "Tarde" | "Parcial";
  delay: string;
  late: boolean;
  note: string | null;
  node: "pending" | "ok" | "late" | "partial";
  tone: "ok" | "warn" | "info";
  receiptId: string | null;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatDisplayDate(iso: string): string {
  const [y, m, d] = iso.split("-");
  if (!y || !m || !d) return iso;
  return `${d}/${m}/${y}`;
}

function dueIso(year: number, monthIndex: number, paymentDay: number): string {
  const last = new Date(year, monthIndex + 1, 0).getDate();
  const day = Math.min(Math.max(1, paymentDay), last);
  return `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
}

/**
 * Due date inside the rent calendar month (same_month billing).
 */
export function dueDateInCalendarMonth(
  periodYear: number,
  periodMonthIndex: number,
  paymentDay: number,
): string {
  return dueIso(periodYear, periodMonthIndex, paymentDay);
}

/**
 * Rent for period month M is due by paymentDay of month M+1
 * (e.g. Nov 1–30 → due Dec 5 when paymentDay is 5).
 */
export function dueDateForPeriod(
  periodYear: number,
  periodMonthIndex: number,
  paymentDay: number,
): string {
  let dueYear = periodYear;
  let dueMonthIndex = periodMonthIndex + 1;
  if (dueMonthIndex > 11) {
    dueMonthIndex = 0;
    dueYear += 1;
  }
  return dueIso(dueYear, dueMonthIndex, paymentDay);
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00`);
  const b = new Date(`${toIso}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function shortMonth(monthIndex: number): string {
  return monthNameEs(monthIndex).slice(0, 3);
}

/**
 * Map one receipt to a payment history row using tenant payment day / rent.
 */
function rowFromReceipt(
  tenant: TenantLike,
  receipt: ReceiptLike,
): PaymentHistoryRow {
  const rent = Number(tenant.rentAmount) || 0;
  const paymentDay = tenant.paymentDay || 5;
  const year = receipt.periodYear;
  const monthIndex = receipt.periodMonth - 1;
  const key = `${year}-${receipt.periodMonth}`;
  const due = dueDateForPeriod(year, monthIndex, paymentDay);
  const periodLabel = `${shortMonth(monthIndex)} ${year}`;
  const dueDayLabel = Number(due.slice(8, 10));
  const dueMonthLabel = shortMonth(Number(due.slice(5, 7)) - 1);

  if (receipt.status === "pendiente") {
    return {
      periodKey: key,
      periodLabel,
      monthIndex,
      year,
      due: formatDisplayDate(due),
      paid: "—",
      amount: formatRdPlain(receipt.amount),
      amountValue: receipt.amount,
      balance: formatRdPlain(Math.max(0, rent - receipt.amount) || rent),
      balanceValue: Math.max(0, rent - receipt.amount) || rent,
      status: "Pendiente",
      delay: "—",
      late: false,
      note: null,
      node: "pending",
      tone: "warn",
      receiptId: receipt.id,
    };
  }

  if (receipt.status === "parcial") {
    const paidAmount = readPartialPaidAmount(receipt);
    const balance = Math.max(0, rent - paidAmount);
    const delayDays = dayDiff(due, receipt.issueDate);
    const late = delayDays > 0;
    return {
      periodKey: key,
      periodLabel,
      monthIndex,
      year,
      due: formatDisplayDate(due),
      paid: formatDisplayDate(receipt.issueDate),
      amount: `${formatRdPlain(paidAmount)} / ${formatRdPlain(rent)}`,
      amountValue: paidAmount,
      balance: formatRdPlain(balance),
      balanceValue: balance,
      status: "Parcial",
      delay: late ? `+${delayDays} d` : "0 d",
      late,
      note: `Abono parcial · faltan ${formatRd(balance)}${
        late ? ` · atraso ${delayDays} días` : ""
      }.`,
      node: "partial",
      tone: "info",
      receiptId: receipt.id,
    };
  }

  const delayDays = dayDiff(due, receipt.issueDate);
  const onTime = delayDays <= 0;
  return {
    periodKey: key,
    periodLabel,
    monthIndex,
    year,
    due: formatDisplayDate(due),
    paid: formatDisplayDate(receipt.issueDate),
    amount: formatRdPlain(receipt.amount),
    amountValue: receipt.amount,
    balance: "0",
    balanceValue: 0,
    status: onTime ? "A tiempo" : "Tarde",
    delay: onTime ? "0 d" : `+${delayDays} d`,
    late: !onTime,
    note: onTime
      ? delayDays < 0
        ? `Pagó ${Math.abs(delayDays)} día${Math.abs(delayDays) === 1 ? "" : "s"} antes del vencimiento (${dueDayLabel} ${dueMonthLabel}).`
        : `Pagó el día de vencimiento (${dueDayLabel} ${dueMonthLabel}).`
      : `Vencía el ${dueDayLabel} ${dueMonthLabel}; pagó el ${Number(receipt.issueDate.slice(8, 10))} ${shortMonth(Number(receipt.issueDate.slice(5, 7)) - 1)}.`,
    node: onTime ? "ok" : "late",
    tone: onTime ? "ok" : "warn",
    receiptId: receipt.id,
  };
}

/**
 * Build payment rows only from receipts that exist in the database.
 */
export function buildTenantPaymentHistory(input: {
  tenant: TenantLike;
  receipts: ReceiptLike[];
  year: number;
  monthIndex?: number | null;
  now?: Date;
  type?: string;
}): PaymentHistoryRow[] {
  const type = input.type ?? "alquiler";

  const matched = input.receipts.filter((r) => {
    if (r.tenantId !== input.tenant.id) return false;
    if (r.type !== type) return false;
    if (r.status === "anulado") return false;
    if (r.periodYear !== input.year) return false;
    if (
      input.monthIndex !== null &&
      input.monthIndex !== undefined &&
      r.periodMonth !== input.monthIndex + 1
    ) {
      return false;
    }
    return true;
  });

  return matched
    .map((receipt) => rowFromReceipt(input.tenant, receipt))
    .sort((a, b) => {
      const av = a.year * 12 + a.monthIndex;
      const bv = b.year * 12 + b.monthIndex;
      return bv - av;
    });
}

export type PaymentStats = {
  totalPaid: number;
  paidCount: number;
  onTimeCount: number;
  lateCount: number;
  punctualityPct: number | null;
  avgLateDays: number | null;
  pendingThisMonth: number;
  pendingDueLabel: string | null;
};

/**
 * Aggregate KPIs from payment history rows.
 */
export function summarizePaymentHistory(
  rows: PaymentHistoryRow[],
  now = new Date(),
): PaymentStats {
  const settled = rows.filter(
    (r) =>
      r.status === "A tiempo" || r.status === "Tarde" || r.status === "Parcial",
  );
  const onTime = rows.filter((r) => r.status === "A tiempo");
  const late = rows.filter(
    (r) => r.status === "Tarde" || (r.status === "Parcial" && r.late),
  );
  const lateDays = late
    .map((r) => Number(String(r.delay).replace(/[^\d]/g, "")) || 0)
    .filter((n) => n > 0);
  const currentKey = `${now.getFullYear()}-${now.getMonth() + 1}`;
  const pendingMonth = rows.find(
    (r) =>
      r.periodKey === currentKey &&
      (r.status === "Pendiente" || r.balanceValue > 0),
  );

  const totalPaid = settled.reduce((sum, r) => sum + r.amountValue, 0);
  const scored =
    onTime.length + late.filter((r) => r.status === "Tarde").length;

  return {
    totalPaid,
    paidCount: settled.length,
    onTimeCount: onTime.length,
    lateCount: late.filter((r) => r.status === "Tarde").length,
    punctualityPct:
      scored > 0 ? Math.round((onTime.length / scored) * 100) : null,
    avgLateDays:
      lateDays.length > 0
        ? Math.round(
            (lateDays.reduce((a, b) => a + b, 0) / lateDays.length) * 10,
          ) / 10
        : null,
    pendingThisMonth: pendingMonth?.balanceValue ?? 0,
    pendingDueLabel: pendingMonth?.due ?? null,
  };
}

const STATUS_LABEL_EN: Record<PaymentHistoryRow["status"], string> = {
  Pendiente: "Pending",
  "A tiempo": "On time",
  Tarde: "Late",
  Parcial: "Partial",
};

/** Table / filter label for a payment status in the UI locale. */
export function paymentStatusLabel(
  status: PaymentHistoryRow["status"],
  locale: "es" | "en" = "es",
): string {
  return locale === "en" ? STATUS_LABEL_EN[status] : status;
}

function parseDisplayDate(display: string): Date | null {
  const m = /^(\d{2})\/(\d{2})\/(\d{4})$/.exec(display);
  if (!m) return null;
  const day = Number(m[1]);
  const month = Number(m[2]);
  const year = Number(m[3]);
  if (!day || !month || !year) return null;
  return new Date(year, month - 1, day, 12, 0, 0);
}

function shortMonthLocale(monthIndex: number, locale: "es" | "en"): string {
  const raw = new Date(2020, monthIndex, 1).toLocaleDateString(
    locale === "en" ? "en-US" : "es-DO",
    { month: "short" },
  );
  return raw.replace(/\.$/, "").slice(0, 3);
}

/**
 * Build timeline note in the active UI locale (row.note stays ES for CSV).
 */
export function paymentNoteForLocale(
  row: PaymentHistoryRow,
  locale: "es" | "en" = "es",
): string | null {
  if (row.status === "Pendiente") return null;

  if (row.status === "Parcial") {
    if (locale === "en") {
      return `Partial payment · ${formatRd(row.balanceValue)} remaining${
        row.late ? ` · ${row.delay} late` : ""
      }.`;
    }
    return (
      row.note ??
      `Abono parcial · faltan ${formatRd(row.balanceValue)}${
        row.late ? ` · atraso ${row.delay}` : ""
      }.`
    );
  }

  const due = parseDisplayDate(row.due);
  const paid = parseDisplayDate(row.paid);
  if (!due || !paid) return locale === "en" ? null : row.note;

  const delayDays = Math.round((paid.getTime() - due.getTime()) / 86_400_000);
  const dueDay = due.getDate();
  const dueMonth = shortMonthLocale(due.getMonth(), locale);
  const paidDay = paid.getDate();
  const paidMonth = shortMonthLocale(paid.getMonth(), locale);

  if (locale === "en") {
    if (delayDays < 0) {
      const n = Math.abs(delayDays);
      return `Paid ${n} day${n === 1 ? "" : "s"} before due (${dueDay} ${dueMonth}).`;
    }
    if (delayDays === 0) {
      return `Paid on the due date (${dueDay} ${dueMonth}).`;
    }
    return `Due ${dueDay} ${dueMonth}; paid ${paidDay} ${paidMonth}.`;
  }

  return row.note;
}

/**
 * Timeline card copy — month + status respect UI locale.
 */
export function toTimelineItem(
  row: PaymentHistoryRow,
  locale: "es" | "en" = "es",
) {
  const monthRaw = new Date(2020, row.monthIndex, 1).toLocaleDateString(
    locale === "en" ? "en-US" : "es-DO",
    { month: "long" },
  );
  const month = monthRaw.charAt(0).toUpperCase() + monthRaw.slice(1);
  const statusBase = paymentStatusLabel(row.status, locale);
  const statusLabel =
    row.status === "Tarde"
      ? locale === "en"
        ? `Late · ${row.delay}`
        : `Tarde · ${row.delay}`
      : statusBase;
  return {
    title: `${month} ${row.year} · ${statusBase.toLowerCase()}`,
    status: statusLabel,
    tone: row.tone,
    due: row.due,
    paid: row.paid,
    amount:
      row.status === "Parcial"
        ? row.amount
        : row.amountValue > 0
          ? formatRd(row.amountValue)
          : row.balanceValue > 0
            ? formatRd(row.balanceValue)
            : "—",
    note: paymentNoteForLocale(row, locale),
    node: row.node,
    periodKey: row.periodKey,
  };
}
