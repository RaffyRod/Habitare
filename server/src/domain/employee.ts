import type { WorkSchedule } from "./workSchedule.js";

export type { WorkSchedule } from "./workSchedule.js";
export type PayFrequency = "monthly" | "biweekly" | "weekly";

export type Employee = {
  id: string;
  fullName: string;
  roleTitle: string;
  salaryAmount: number;
  payFrequency: PayFrequency;
  workSchedule: WorkSchedule;
  isActive: boolean;
  /** ISO date YYYY-MM-DD */
  hiredOn: string;
  /** ISO date YYYY-MM-DD when unlinked; null while active */
  leftOn: string | null;
  notes: string | null;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateEmployeeInput = {
  fullName: string;
  roleTitle: string;
  salaryAmount: number;
  payFrequency: PayFrequency;
  workSchedule?: WorkSchedule;
  isActive?: boolean;
  hiredOn: string;
  leftOn?: string | null;
  notes?: string | null;
  createdByUserId?: string | null;
};

export type UpdateEmployeeInput = {
  fullName?: string;
  roleTitle?: string;
  salaryAmount?: number;
  payFrequency?: PayFrequency;
  workSchedule?: WorkSchedule;
  isActive?: boolean;
  hiredOn?: string;
  leftOn?: string | null;
  notes?: string | null;
};

export type ListEmployeesFilter = {
  activeOnly?: boolean;
  limit?: number;
};

/** Port — building staff payroll (operating expense). */
export interface EmployeeRepository {
  create(input: CreateEmployeeInput): Promise<Employee>;
  update(id: string, input: UpdateEmployeeInput): Promise<Employee | null>;
  findById(id: string): Promise<Employee | null>;
  list(filter?: ListEmployeesFilter): Promise<Employee[]>;
  delete(id: string): Promise<boolean>;
}

/** Months of pay in one calendar month for a frequency. */
export function payFrequencyMonthFactor(frequency: PayFrequency): number {
  if (frequency === "biweekly") return 2;
  if (frequency === "weekly") return 4;
  return 1;
}

function parseIsoDay(iso: string): number | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(iso)) return null;
  const t = Date.parse(`${iso}T12:00:00`);
  return Number.isNaN(t) ? null : t;
}

function daysInMonth(year: number, month: number): number {
  return new Date(year, month, 0).getDate();
}

function clampDay(
  iso: string,
  year: number,
  month: number,
  day: number,
): number {
  const t = parseIsoDay(iso);
  if (t == null) return day;
  const d = new Date(t);
  if (d.getFullYear() !== year || d.getMonth() + 1 !== month) return day;
  return d.getDate();
}

/**
 * Inclusive overlap days between [hiredOn, leftOn|∞] and a calendar month.
 */
export function employmentOverlapDaysInMonth(
  hiredOn: string,
  leftOn: string | null,
  year: number,
  month: number,
): number {
  const hireT = parseIsoDay(hiredOn);
  if (hireT == null) return 0;
  const leaveT = leftOn ? parseIsoDay(leftOn) : null;
  if (leftOn && leaveT == null) return 0;

  const monthStart = Date.parse(
    `${year}-${String(month).padStart(2, "0")}-01T12:00:00`,
  );
  const dim = daysInMonth(year, month);
  const monthEnd = Date.parse(
    `${year}-${String(month).padStart(2, "0")}-${String(dim).padStart(2, "0")}T12:00:00`,
  );

  if (hireT > monthEnd) return 0;
  if (leaveT != null && leaveT < monthStart) return 0;

  const startDay = hireT > monthStart ? clampDay(hiredOn, year, month, 1) : 1;
  const endDay =
    leaveT != null && leaveT < monthEnd
      ? clampDay(leftOn!, year, month, dim)
      : dim;
  return Math.max(0, endDay - startDay + 1);
}

/** Full-month salary in cents (before proration). */
export function salaryMonthFullCents(
  salaryAmount: number,
  frequency: PayFrequency,
): number {
  if (!Number.isFinite(salaryAmount) || salaryAmount <= 0) return 0;
  return Math.round(salaryAmount * 100) * payFrequencyMonthFactor(frequency);
}

/**
 * Prorated salary cents for one calendar month by employment overlap days.
 */
export function salaryMonthProratedCents(
  salaryAmount: number,
  frequency: PayFrequency,
  hiredOn: string,
  leftOn: string | null,
  year: number,
  month: number,
): number {
  const overlap = employmentOverlapDaysInMonth(hiredOn, leftOn, year, month);
  if (overlap <= 0) return 0;
  const dim = daysInMonth(year, month);
  const full = salaryMonthFullCents(salaryAmount, frequency);
  return Math.round((full * overlap) / dim);
}

/**
 * Salary cost in cents for a Contabilidad period (month or year-to-date months).
 * Uses hire/leave dates with day proration. Vacations do not reduce pay.
 */
export function salaryPeriodCentsForEmployee(
  employee: Pick<
    Employee,
    "salaryAmount" | "payFrequency" | "hiredOn" | "leftOn"
  >,
  year: number,
  month: number | null,
  monthCountForYear: number,
): number {
  if (month != null) {
    return salaryMonthProratedCents(
      employee.salaryAmount,
      employee.payFrequency,
      employee.hiredOn,
      employee.leftOn,
      year,
      month,
    );
  }
  const months = Math.max(0, Math.min(12, Math.trunc(monthCountForYear)));
  let total = 0;
  for (let m = 1; m <= months; m++) {
    total += salaryMonthProratedCents(
      employee.salaryAmount,
      employee.payFrequency,
      employee.hiredOn,
      employee.leftOn,
      year,
      m,
    );
  }
  return total;
}

/**
 * @deprecated Prefer salaryPeriodCentsForEmployee with hire/leave dates.
 * Kept for simple full-month math in tests.
 */
export function salaryPeriodCents(
  salaryAmount: number,
  frequency: PayFrequency,
  monthCount: number,
): number {
  const months = Math.max(0, Math.trunc(monthCount));
  if (!Number.isFinite(salaryAmount) || salaryAmount <= 0 || months === 0) {
    return 0;
  }
  return (
    Math.round(salaryAmount * 100) * payFrequencyMonthFactor(frequency) * months
  );
}
