import type { BillingCollectionMode } from "./billingPeriod";
import { getDefaultBillingPeriod } from "./billingPeriod";
import { dueDateForPeriod, dueDateInCalendarMonth } from "./paymentHistory";
import { isRentDueInMonth, type RentRecurrence } from "./rentRecurrence";

export type MoraTenantLike = {
  id: string;
  fullName: string;
  section: string;
  apartment: string;
  rentAmount: number;
  paymentDay: number;
  isActive: boolean;
  rentRecurrence?: RentRecurrence | null;
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  createdAt?: string | null;
  contractStart?: string | null;
};

export type MoraReceiptLike = {
  tenantId: string;
  periodYear: number;
  periodMonth: number;
  status: string;
  type?: string;
};

export type MoraNotificationLike = {
  id?: string;
  tenantId: string;
  kind: string;
  periodYear: number;
  periodMonth: number;
  status: string;
};

export type MoraEligibleRow = {
  tenantId: string;
  tenantName: string;
  unit: string;
  rentAmount: number;
  periodYear: number;
  periodMonth: number;
  periodLabel: string;
  dueIso: string;
  dueLabel: string;
  daysLate: number;
  moraAmount: number;
  existingNotificationId?: string;
  existingStatus?: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00`);
  const b = new Date(`${toIso}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

function shortMonth(monthIndex: number): string {
  const names = [
    "Ene",
    "Feb",
    "Mar",
    "Abr",
    "May",
    "Jun",
    "Jul",
    "Ago",
    "Sep",
    "Oct",
    "Nov",
    "Dic",
  ];
  return names[monthIndex] ?? "";
}

function formatDueLabel(iso: string): string {
  const day = Number(iso.slice(8, 10));
  const monthIndex = Number(iso.slice(5, 7)) - 1;
  const year = iso.slice(0, 4);
  return `${day} ${shortMonth(monthIndex).toLowerCase()} ${year}`;
}

/**
 * Active tenants whose last closed rent period is unpaid and ≥5 days past due.
 */
export function listMoraEligible(input: {
  tenants: MoraTenantLike[];
  receipts: MoraReceiptLike[];
  notifications: MoraNotificationLike[];
  moraPercent: number;
  todayIso?: string;
  minDaysLate?: number;
  /** Defaults to next_month (previous calendar month + due M+1). */
  billingMode?: BillingCollectionMode;
  /** Manual period override (1–12). Defaults to billing default for today. */
  periodYear?: number;
  periodMonth?: number;
}): MoraEligibleRow[] {
  const today = input.todayIso ?? new Date().toISOString().slice(0, 10);
  const minDays = input.minDaysLate ?? 5;
  const pct = Number(input.moraPercent) || 0;
  const mode = input.billingMode ?? "next_month";
  const rows: MoraEligibleRow[] = [];

  const todayDate = new Date(`${today}T12:00:00`);
  const defaultPeriod = getDefaultBillingPeriod(todayDate, mode);
  const periodYear = input.periodYear ?? defaultPeriod.year;
  const periodMonth = input.periodMonth ?? defaultPeriod.month;
  const periodMonthIndex = periodMonth - 1;

  for (const tenant of input.tenants) {
    if (!tenant.isActive) continue;
    if (!isRentDueInMonth(tenant, periodMonth, periodYear)) continue;
    const paymentDay = tenant.paymentDay || 5;
    const dueIso =
      mode === "same_month"
        ? dueDateInCalendarMonth(periodYear, periodMonthIndex, paymentDay)
        : dueDateForPeriod(periodYear, periodMonthIndex, paymentDay);
    const daysLate = dayDiff(dueIso, today);
    if (daysLate < minDays) continue;

    // Only full alquiler payment clears mora. Parcial / pendiente / depósito
    // leave the tenant eligible (still owes rent for the period).
    const paidInFull = input.receipts.some(
      (r) =>
        r.tenantId === tenant.id &&
        r.periodYear === periodYear &&
        r.periodMonth === periodMonth &&
        (r.type == null || r.type === "alquiler") &&
        r.status === "pagado",
    );
    if (paidInFull) continue;

    // Any active mora (incl. desestimada) blocks Generar — re-emit only via ACL.
    const existing = input.notifications.find(
      (n) =>
        n.kind === "mora" &&
        n.tenantId === tenant.id &&
        n.periodYear === periodYear &&
        n.periodMonth === periodMonth &&
        n.status !== "anulada",
    );

    const rent = Number(tenant.rentAmount) || 0;
    rows.push({
      tenantId: tenant.id,
      tenantName: tenant.fullName,
      unit: `${tenant.section}${tenant.apartment}`,
      rentAmount: rent,
      periodYear,
      periodMonth,
      periodLabel: `${shortMonth(periodMonthIndex)} ${periodYear}`,
      dueIso,
      dueLabel: formatDueLabel(dueIso),
      daysLate,
      moraAmount: Math.round(((rent * pct) / 100) * 100) / 100,
      existingNotificationId: existing?.id,
      existingStatus: existing?.status,
    });
  }

  return rows.sort((a, b) => b.daysLate - a.daysLate);
}

export function moneyPlain(n: number): string {
  return n.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export { pad2 };
