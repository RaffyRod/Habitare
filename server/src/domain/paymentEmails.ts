import type { Tenant } from "./tenant.js";

export type PaymentEmailKind = "reminder_due" | "mora_notice";

export type PaymentEmailCandidate = {
  kind: PaymentEmailKind;
  tenantId: string;
  tenantName: string;
  unit: string;
  toEmail: string;
  periodYear: number;
  periodMonth: number;
  dueIso: string;
  daysOffset: number;
  rentAmount: number;
  moraAmount: number;
};

export type ReceiptLike = {
  tenantId: string;
  periodYear: number;
  periodMonth: number;
  type?: string;
  status: string;
};

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function todayIso(now: Date): string {
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`;
}

function dayDiff(fromIso: string, toIso: string): number {
  const a = new Date(`${fromIso}T12:00:00`);
  const b = new Date(`${toIso}T12:00:00`);
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Rent for month M is due paymentDay of M+1 (next_month collection). */
export function dueIsoForRentPeriod(
  periodYear: number,
  periodMonth: number,
  paymentDay: number,
): string {
  let dueYear = periodYear;
  let dueMonth = periodMonth + 1;
  if (dueMonth > 12) {
    dueMonth = 1;
    dueYear += 1;
  }
  const daysInMonth = new Date(dueYear, dueMonth, 0).getDate();
  const day = Math.min(Math.max(1, paymentDay || 1), daysInMonth);
  return `${dueYear}-${pad2(dueMonth)}-${pad2(day)}`;
}

function periodOnOrAfterStart(
  tenant: Pick<Tenant, "rentStartsOn" | "createdAt">,
  year: number,
  month: number,
): boolean {
  const iso = tenant.rentStartsOn;
  if (iso) {
    const m = /^(\d{4})-(\d{2})/.exec(iso);
    if (m) {
      const sy = Number(m[1]);
      const sm = Number(m[2]);
      if (year < sy) return false;
      if (year === sy && month < sm) return false;
      return true;
    }
  }
  const cy = tenant.createdAt.getUTCFullYear();
  const cm = tenant.createdAt.getUTCMonth() + 1;
  if (year < cy) return false;
  if (year === cy && month < cm) return false;
  return true;
}

export function tenantOwesRentInPeriod(
  tenant: Pick<
    Tenant,
    "rentRecurrence" | "billingMonth" | "rentStartsOn" | "createdAt"
  >,
  periodYear: number,
  periodMonth: number,
): boolean {
  if (!periodOnOrAfterStart(tenant, periodYear, periodMonth)) return false;
  if (tenant.rentRecurrence !== "annual") return true;
  const billing =
    Number.isInteger(tenant.billingMonth) &&
    Number(tenant.billingMonth) >= 1 &&
    Number(tenant.billingMonth) <= 12
      ? Number(tenant.billingMonth)
      : 1;
  return billing === periodMonth;
}

function paidInFull(
  receipts: readonly ReceiptLike[],
  tenantId: string,
  periodYear: number,
  periodMonth: number,
): boolean {
  return receipts.some(
    (r) =>
      r.tenantId === tenantId &&
      r.periodYear === periodYear &&
      r.periodMonth === periodMonth &&
      (r.type == null || r.type === "alquiler") &&
      r.status === "pagado",
  );
}

/**
 * Default rent period for next_month billing on a calendar day.
 * Dec 12 → November 2026.
 */
export function defaultRentPeriod(now: Date): { year: number; month: number } {
  const idx = now.getFullYear() * 12 + now.getMonth() - 1;
  return { year: Math.floor(idx / 12), month: (idx % 12) + 1 };
}

/** Calendar due month → rent period (Dec due → November rent). */
export function rentPeriodForDueMonth(
  dueYear: number,
  dueMonth: number,
): { year: number; month: number } {
  let month = dueMonth - 1;
  let year = dueYear;
  if (month < 1) {
    month = 12;
    year -= 1;
  }
  return { year, month };
}

function addCalendarDays(iso: string, days: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + days);
  return todayIso(d);
}

/**
 * Candidates for reminder (exactly 5 days before due) and mora notice
 * (≥5 days late), matching Contabilidad next_month due dates.
 */
export function listPaymentEmailCandidates(input: {
  tenants: readonly Tenant[];
  receipts: readonly ReceiptLike[];
  moraPercent: number;
  now?: Date;
  reminderDaysBefore?: number;
  moraMinDaysLate?: number;
}): PaymentEmailCandidate[] {
  const now = input.now ?? new Date();
  const today = todayIso(now);
  const reminderBefore = input.reminderDaysBefore ?? 5;
  const moraMin = input.moraMinDaysLate ?? 5;
  const pct = Number(input.moraPercent) || 0;
  const moraPeriod = defaultRentPeriod(now);
  const reminderDueIso = addCalendarDays(today, reminderBefore);
  const reminderDueYear = Number(reminderDueIso.slice(0, 4));
  const reminderDueMonth = Number(reminderDueIso.slice(5, 7));
  const reminderPeriod = rentPeriodForDueMonth(
    reminderDueYear,
    reminderDueMonth,
  );
  const out: PaymentEmailCandidate[] = [];

  for (const tenant of input.tenants) {
    if (!tenant.isActive) continue;
    const toEmail = tenant.email?.trim().toLowerCase() ?? "";
    if (!toEmail || !toEmail.includes("@")) continue;

    const rent = Number(tenant.rentAmount) || 0;
    const moraAmount = Math.round(((rent * pct) / 100) * 100) / 100;
    const unit = `${tenant.section}${tenant.apartment}`;

    if (
      tenantOwesRentInPeriod(
        tenant,
        reminderPeriod.year,
        reminderPeriod.month,
      ) &&
      !paidInFull(
        input.receipts,
        tenant.id,
        reminderPeriod.year,
        reminderPeriod.month,
      )
    ) {
      const dueIso = dueIsoForRentPeriod(
        reminderPeriod.year,
        reminderPeriod.month,
        tenant.paymentDay,
      );
      if (dueIso === reminderDueIso) {
        out.push({
          kind: "reminder_due",
          tenantId: tenant.id,
          tenantName: tenant.fullName,
          unit,
          toEmail,
          periodYear: reminderPeriod.year,
          periodMonth: reminderPeriod.month,
          dueIso,
          daysOffset: reminderBefore,
          rentAmount: rent,
          moraAmount,
        });
      }
    }

    if (
      tenantOwesRentInPeriod(tenant, moraPeriod.year, moraPeriod.month) &&
      !paidInFull(input.receipts, tenant.id, moraPeriod.year, moraPeriod.month)
    ) {
      const dueIso = dueIsoForRentPeriod(
        moraPeriod.year,
        moraPeriod.month,
        tenant.paymentDay,
      );
      const daysLate = dayDiff(dueIso, today);
      if (daysLate >= moraMin) {
        out.push({
          kind: "mora_notice",
          tenantId: tenant.id,
          tenantName: tenant.fullName,
          unit,
          toEmail,
          periodYear: moraPeriod.year,
          periodMonth: moraPeriod.month,
          dueIso,
          daysOffset: daysLate,
          rentAmount: rent,
          moraAmount,
        });
      }
    }
  }

  return out;
}

export function formatPaymentEmail(input: {
  candidate: PaymentEmailCandidate;
  siteName: string;
  landlordPhone?: string | null;
}): { subject: string; text: string } {
  const c = input.candidate;
  const rent = c.rentAmount.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const mora = c.moraAmount.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
  const site = input.siteName.trim() || "Habitare";
  const phone = input.landlordPhone?.trim();

  if (c.kind === "reminder_due") {
    const subject = `${site}: recordatorio de alquiler · ${c.unit}`;
    const text = [
      `Hola ${c.tenantName},`,
      "",
      `Le recordamos que el alquiler del apto. ${c.unit} (RD$ ${rent}) vence el ${c.dueIso} (en ${c.daysOffset} días).`,
      "",
      `Residencial: ${site}`,
      phone ? `Contacto: ${phone}` : null,
      "",
      "Este mensaje fue enviado automáticamente por Habitare.",
    ]
      .filter((line) => line != null)
      .join("\n");
    return { subject, text };
  }

  const subject = `${site}: aviso de mora · ${c.unit}`;
  const text = [
    `Hola ${c.tenantName},`,
    "",
    `El alquiler del apto. ${c.unit} (RD$ ${rent}) venció el ${c.dueIso} y lleva ${c.daysOffset} días de atraso.`,
    `Según la política del residencial, aplica una mora de RD$ ${mora}.`,
    "",
    `Residencial: ${site}`,
    phone ? `Contacto: ${phone}` : null,
    "",
    "Este mensaje fue enviado automáticamente por Habitare.",
  ]
    .filter((line) => line != null)
    .join("\n");
  return { subject, text };
}
