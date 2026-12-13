import type { Employee, EmployeeRepository } from "../../domain/employee.js";
import { salaryPeriodCentsForEmployee } from "../../domain/employee.js";
import type { LegalExpenseRepository } from "../../domain/legalExpense.js";
import type {
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import type { GananciasSnapshotRepository } from "../../domain/gananciasSnapshot.js";
import {
  dueDateForBillingMonth,
  rentAmountOnDueDate,
  type TenantRentRate,
  type TenantRentRateRepository,
} from "../../domain/tenantRentRate.js";
import {
  buildAptMoney,
  buildStructureMoney,
  collectedRentCents,
  fromCents,
  pickBestApt,
  pickWorstApt,
  rentShortfallCents,
  toCents,
  type StructureMoney,
} from "../../domain/gananciasMath.js";
import { assertHasPermission } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

function expectedRentCentsForTenantPeriod(
  tenant: Tenant,
  rates: Pick<TenantRentRate, "amount" | "effectiveFrom">[],
  year: number,
  month: number | null,
): number {
  const monthsInScope = expectedRentPeriodsForTenant(
    tenant,
    year,
    month,
    new Date(),
    rates,
  );
  if (monthsInScope <= 0) return 0;
  if (month != null) {
    const due = dueDateForBillingMonth(year, month, tenant.paymentDay);
    return toCents(rentAmountOnDueDate(rates, due, tenant.rentAmount));
  }
  let cents = 0;
  for (let m = 1; m <= 12; m++) {
    if (expectedRentPeriodsForTenant(tenant, year, m, new Date(), rates) <= 0) {
      continue;
    }
    const due = dueDateForBillingMonth(year, m, tenant.paymentDay);
    cents += toCents(rentAmountOnDueDate(rates, due, tenant.rentAmount));
  }
  return cents;
}

/** Payroll by hire/leave overlap; vacations do not reduce pay. */
function salariesCentsForPeriod(
  employees: readonly Employee[],
  year: number,
  month: number | null,
  yearMonthCount: number,
): number {
  if (yearMonthCount <= 0) return 0;
  let total = 0;
  for (const e of employees) {
    total += salaryPeriodCentsForEmployee(e, year, month, yearMonthCount);
  }
  return total;
}

export type GananciasQuery = {
  year: number;
  /** 1–12 for month mode; omit / null for full year */
  month?: number | null;
};

export type GananciasApartmentRow = {
  key: string;
  section: string;
  apartment: string;
  tenantName: string;
  /** Active tenant id when known (for Generar recibo deep-link). */
  tenantId: string | null;
  /** False when the unit’s tenant is baja — still listed if they have activity. */
  isActive: boolean;
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

/**
 * Months of expected rent in scope. Inactive tenants → 0 (no inflated pending).
 * Year mode uses elapsed months in that calendar year (1–12).
 */
function isFuturePeriod(
  year: number,
  month: number,
  now: Date = new Date(),
): boolean {
  const cy = now.getFullYear();
  const cm = now.getMonth() + 1;
  return year > cy || (year === cy && month > cm);
}

export function expectedRentMonthCount(
  year: number,
  month: number | null,
  isActive: boolean,
  now: Date = new Date(),
): number {
  if (!isActive) return 0;
  if (month != null) {
    return isFuturePeriod(year, month, now) ? 0 : 1;
  }
  const cy = now.getFullYear();
  const cm = now.getMonth() + 1;
  if (year < cy) return 12;
  if (year > cy) return 0;
  return Math.min(12, Math.max(1, cm));
}

function parseYearMonth(
  iso: string | null | undefined,
): { year: number; month: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})/.exec(iso);
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }
  return { year, month };
}

/**
 * Occupancy / expected-rent start. When rate history exists, use the earliest
 * rate so later adjust-rent updates to rentStartsOn do not erase past months.
 */
function rentStartYearMonth(
  tenant: Pick<Tenant, "rentStartsOn" | "createdAt">,
  rates: Pick<TenantRentRate, "effectiveFrom">[] = [],
): { year: number; month: number } | null {
  let earliestIso: string | null = tenant.rentStartsOn;
  for (const rate of rates) {
    if (!earliestIso || rate.effectiveFrom < earliestIso) {
      earliestIso = rate.effectiveFrom;
    }
  }
  const fromIso = parseYearMonth(earliestIso);
  if (fromIso) return fromIso;
  if (!tenant.createdAt) return null;
  return {
    year: tenant.createdAt.getUTCFullYear(),
    month: tenant.createdAt.getUTCMonth() + 1,
  };
}

function periodOnOrAfterStart(
  start: { year: number; month: number } | null,
  year: number,
  month: number,
): boolean {
  if (!start) return true;
  if (year > start.year) return true;
  if (year < start.year) return false;
  return month >= start.month;
}

/**
 * Expected rent periods for a tenant (monthly × months after start, annual × 0|1).
 */
export function expectedRentPeriodsForTenant(
  tenant: Pick<
    Tenant,
    | "isActive"
    | "rentRecurrence"
    | "billingMonth"
    | "rentStartsOn"
    | "createdAt"
  >,
  year: number,
  month: number | null,
  now: Date = new Date(),
  rates: Pick<TenantRentRate, "effectiveFrom">[] = [],
): number {
  if (!tenant.isActive) return 0;
  const start = rentStartYearMonth(tenant, rates);
  if (tenant.rentRecurrence === "annual") {
    const billingMonth =
      Number.isInteger(tenant.billingMonth) &&
      Number(tenant.billingMonth) >= 1 &&
      Number(tenant.billingMonth) <= 12
        ? Number(tenant.billingMonth)
        : 1;
    if (!periodOnOrAfterStart(start, year, billingMonth)) return 0;
    if (month != null) {
      if (isFuturePeriod(year, month, now)) return 0;
      return month === billingMonth ? 1 : 0;
    }
    const cy = now.getFullYear();
    const cm = now.getMonth() + 1;
    if (year < cy) return 1;
    if (year > cy) return 0;
    return billingMonth <= cm ? 1 : 0;
  }
  if (month != null) {
    if (isFuturePeriod(year, month, now)) return 0;
    return periodOnOrAfterStart(start, year, month) ? 1 : 0;
  }
  const cy = now.getFullYear();
  const cm = now.getMonth() + 1;
  if (year > cy) return 0;
  let from = 1;
  let to = year < cy ? 12 : Math.min(12, Math.max(1, cm));
  if (start) {
    if (start.year > year) return 0;
    if (start.year === year) from = Math.max(from, start.month);
  }
  if (from > to) return 0;
  return to - from + 1;
}

export type GananciasMonthPoint = {
  month: number;
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

export type GananciasReport = {
  year: number;
  month: number | null;
  mode: "month" | "year";
  formulaLead: string;
  formula: string;
  structure: StructureMoney;
  /**
   * SSOT for Tablero «Falta por cobrar» and Contabilidad «Alquiler pendiente»:
   * sum of active apt rent shortfalls (expected − cobrado), not expense-gap.
   */
  rentPending: number;
  apartments: GananciasApartmentRow[];
  bestApt: GananciasApartmentRow | null;
  worstApt: GananciasApartmentRow | null;
  monthly: GananciasMonthPoint[];
};

function aptKey(section: string, apartment: string): string {
  return `${section.trim().toUpperCase()}|${apartment.trim().toUpperCase()}`;
}

/**
 * Year-scoped rows count in year totals and, for monthly series, in the
 * performedOn month (fallback: January) so sum(monthly) matches year.
 */
function yearScopedMonth(row: MaintenanceReport): number {
  if (
    row.periodMonth != null &&
    row.periodMonth >= 1 &&
    row.periodMonth <= 12
  ) {
    return row.periodMonth;
  }
  const d = new Date(`${row.performedOn}T12:00:00`);
  if (!Number.isNaN(d.getTime()) && d.getFullYear() === row.periodYear) {
    return d.getMonth() + 1;
  }
  return 1;
}

function maintenanceInPeriod(
  row: MaintenanceReport,
  year: number,
  month: number | null,
): boolean {
  if (row.periodYear !== year) return false;
  if (row.status === "archived") return false;
  if (month == null) {
    return (
      row.periodKind === "month" ||
      row.periodKind === "year" ||
      row.periodKind === "week"
    );
  }
  if (row.periodKind === "year") return yearScopedMonth(row) === month;
  if (row.periodKind === "month") return row.periodMonth === month;
  if (row.periodKind === "week") return row.periodMonth === month;
  return false;
}

/**
 * Aggregates real collected rent (pagado + partial abonos), maintenance and
 * legal expenses into structure + per-apartment nets. Never uses projected rent.
 */
export class GetGanancias {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly receipts: ReceiptRepository,
    private readonly maintenance: MaintenanceRepository,
    private readonly legalExpenses: LegalExpenseRepository,
    private readonly employees: EmployeeRepository,
    private readonly snapshots?: GananciasSnapshotRepository | null,
    private readonly rentRates?: TenantRentRateRepository | null,
  ) {}

  /**
   * Recompute + persist month and year ledgers after money in/out.
   * Safe to call from receipt/expense write paths (no permission check).
   */
  async refreshAfterMoneyMove(year: number, month: number): Promise<void> {
    const m = Math.min(12, Math.max(1, Math.trunc(month)));
    await this.computeAndPersist({ year, month: m });
    await this.computeAndPersist({ year, month: null });
  }

  async execute(
    actorRole: UserRole,
    actorPermissions: readonly PermissionKey[],
    query: GananciasQuery,
  ): Promise<GananciasReport> {
    assertHasPermission(
      { role: actorRole, permissions: [...actorPermissions] },
      "pages.ganancias",
    );
    return this.computeAndPersist(query);
  }

  private async computeAndPersist(
    query: GananciasQuery,
  ): Promise<GananciasReport> {
    const year = query.year;
    const month =
      query.month == null || Number.isNaN(query.month)
        ? null
        : Math.min(12, Math.max(1, Math.trunc(query.month)));
    const mode = month == null ? "year" : "month";

    const [tenantList, receiptList, maintList, legalList, employeeList] =
      await Promise.all([
        this.tenants.list(),
        this.receipts.list(),
        this.maintenance.list({ periodYear: year, limit: 5000 }),
        this.legalExpenses.list({
          year,
          month: month ?? undefined,
          limit: 5000,
        }),
        this.employees.list({ limit: 2000 }),
      ]);

    const tenantsById = new Map(tenantList.map((t) => [t.id, t]));
    /** Collected rent keyed by tenant — avoids unit-reuse pollution. */
    const incomeByTenant = new Map<string, number>();
    const incomeByApt = new Map<string, number>();
    const maintByApt = new Map<string, number>();
    const legalByApt = new Map<string, number>();
    let maintAreasCents = 0;

    for (const r of receiptList) {
      const collected = collectedRentCents(r);
      if (collected <= 0) continue;
      if (r.periodYear !== year) continue;
      if (month != null && r.periodMonth !== month) continue;
      const tenant = tenantsById.get(r.tenantId);
      if (!tenant) continue;
      const key = aptKey(tenant.section, tenant.apartment);
      incomeByTenant.set(
        tenant.id,
        (incomeByTenant.get(tenant.id) ?? 0) + collected,
      );
      incomeByApt.set(key, (incomeByApt.get(key) ?? 0) + collected);
    }

    for (const m of maintList) {
      if (!maintenanceInPeriod(m, year, month)) continue;
      const cost = toCents(m.cost);
      if (m.scope === "area" || m.scope === "infrastructure") {
        maintAreasCents += cost;
        continue;
      }
      let key: string | null = null;
      if (m.scope === "apartment" && m.section && m.apartment) {
        key = aptKey(m.section, m.apartment);
      } else if (m.scope === "tenant" && m.tenantId) {
        const tenant = tenantsById.get(m.tenantId);
        if (tenant) key = aptKey(tenant.section, tenant.apartment);
      }
      if (!key) continue;
      maintByApt.set(key, (maintByApt.get(key) ?? 0) + cost);
    }

    // Legal list already filtered by year/month in repo when month set;
    // when year mode, repo only filters year.
    for (const e of legalList) {
      if (month != null) {
        const d = new Date(e.expenseDate + "T12:00:00");
        if (d.getFullYear() !== year || d.getMonth() + 1 !== month) continue;
      } else {
        const d = new Date(e.expenseDate + "T12:00:00");
        if (d.getFullYear() !== year) continue;
      }
      const tenant = tenantsById.get(e.tenantId);
      if (!tenant) continue;
      const key = aptKey(tenant.section, tenant.apartment);
      legalByApt.set(key, (legalByApt.get(key) ?? 0) + toCents(e.amount));
    }

    const keys = new Set<string>([
      ...incomeByApt.keys(),
      ...maintByApt.keys(),
      ...legalByApt.keys(),
    ]);

    const tenantByApt = new Map<string, Tenant>();
    for (const t of tenantList) {
      const key = aptKey(t.section, t.apartment);
      const prev = tenantByApt.get(key);
      if (!prev || (t.isActive && !prev.isActive)) tenantByApt.set(key, t);
    }

    const ratesByTenant = new Map<string, TenantRentRate[]>();
    if (this.rentRates) {
      const ids = [...new Set(tenantList.map((t) => t.id))];
      const allRates = await this.rentRates.listByTenantIds(ids);
      for (const rate of allRates) {
        const list = ratesByTenant.get(rate.tenantId) ?? [];
        list.push(rate);
        ratesByTenant.set(rate.tenantId, list);
      }
    }

    // Active tenants with expected rent in this period (avoids empty 0/0/0 rows
    // for units not yet effective or outside recurrence).
    for (const t of tenantList) {
      if (!t.isActive) continue;
      const rates = ratesByTenant.get(t.id) ?? [];
      if (
        expectedRentPeriodsForTenant(
          t,
          year,
          month ?? null,
          new Date(),
          rates,
        ) <= 0
      ) {
        continue;
      }
      keys.add(aptKey(t.section, t.apartment));
    }

    const apartments: GananciasApartmentRow[] = [...keys]
      .map((key) => {
        const tenant = tenantByApt.get(key);
        const [section, apartment] = key.split("|");
        // Prefer the displayed tenant's own cobrado so a prior occupant on the
        // same unit cannot zero the successor's faltante or inflate heroes.
        const incomeCents = tenant
          ? (incomeByTenant.get(tenant.id) ?? 0)
          : (incomeByApt.get(key) ?? 0);
        const money = buildAptMoney({
          incomeCents,
          maintCents: maintByApt.get(key) ?? 0,
          legalCents: legalByApt.get(key) ?? 0,
        });
        const expectedRentCents = tenant
          ? expectedRentCentsForTenantPeriod(
              tenant,
              ratesByTenant.get(tenant.id) ?? [],
              year,
              month ?? null,
            )
          : 0;
        return {
          key,
          section: tenant?.section ?? section,
          apartment: tenant?.apartment ?? apartment,
          tenantName: tenant?.fullName ?? "—",
          tenantId: tenant?.id ?? null,
          isActive: Boolean(tenant?.isActive),
          ...money,
          // Table "Faltante" = unpaid rent (expected − cobrado), not expense gap.
          faltante: fromCents(
            rentShortfallCents(expectedRentCents, incomeCents),
          ),
        };
      })
      .filter(
        (row) =>
          row.income !== 0 ||
          row.maint !== 0 ||
          row.legal !== 0 ||
          row.faltante !== 0 ||
          row.gain !== 0,
      )
      .sort((a, b) =>
        a.section === b.section
          ? a.apartment.localeCompare(b.apartment, "es")
          : a.section.localeCompare(b.section, "es"),
      );

    // Cobrado: active tenants only (matches Dashboard).
    // Egresos aptos/legales: all period costs, including vacant/orphan units.
    let incomeCents = 0;
    let maintAptsCents = 0;
    let legalCents = 0;
    for (const row of apartments) {
      if (row.isActive) {
        incomeCents += toCents(row.income);
      }
      maintAptsCents += toCents(row.maint);
      legalCents += toCents(row.legal);
    }

    const salaryMonths = expectedRentMonthCount(year, month, true);
    const salariesCents = salariesCentsForPeriod(
      employeeList,
      year,
      month,
      salaryMonths,
    );

    const structure = buildStructureMoney({
      incomeCents,
      maintAptsCents,
      maintAreasCents,
      legalCents,
      salariesCents,
    });

    let rentPendingCents = 0;
    for (const row of apartments) {
      if (!row.isActive) continue;
      rentPendingCents += toCents(row.faltante);
    }
    const rentPending = fromCents(rentPendingCents);

    const rankPool = apartments.filter((row) => row.isActive);
    const bestApt = pickBestApt(rankPool.length > 0 ? rankPool : apartments);
    const worstApt = pickWorstApt(rankPool.length > 0 ? rankPool : apartments);

    const monthly = await this.buildMonthlySeries(
      year,
      tenantList,
      receiptList,
      maintList,
      tenantsById,
      employeeList,
    );

    if (this.snapshots) {
      await this.snapshots.upsertPeriod({
        periodYear: year,
        periodMonth: month ?? 0,
        income: structure.income,
        maintApts: structure.maintApts,
        maintAreas: structure.maintAreas,
        legal: structure.legal,
        salaries: structure.salaries,
        egresos: structure.egresos,
        gain: structure.gain,
        faltante: structure.faltante,
        apartments: apartments.map((a) => ({
          section: a.section,
          apartment: a.apartment,
          tenantName: a.tenantName,
          income: a.income,
          maint: a.maint,
          legal: a.legal,
          egresos: a.egresos,
          gain: a.gain,
          faltante: a.faltante,
        })),
      });
      if (mode === "year") {
        for (const point of monthly) {
          await this.snapshots.upsertPeriod({
            periodYear: year,
            periodMonth: point.month,
            income: point.income,
            maintApts: point.maintApts,
            maintAreas: point.maintAreas,
            legal: point.legal,
            salaries: point.salaries,
            egresos: point.egresos,
            gain: point.gain,
            faltante: point.faltante,
            apartments: [],
          });
        }
      }
    }

    return {
      year,
      month,
      mode,
      formulaLead: mode === "year" ? "Valores de los 12 meses" : "",
      formula:
        "Alquiler cobrado de activos (pagado + abonos) − mant. aptos − mant. áreas − legales − salarios",
      structure,
      rentPending,
      apartments,
      bestApt,
      worstApt,
      monthly,
    };
  }

  private async buildMonthlySeries(
    year: number,
    tenantList: Tenant[],
    receiptList: Receipt[],
    maintList: MaintenanceReport[],
    tenantsById: Map<string, Tenant>,
    employeeList: Employee[],
  ): Promise<GananciasMonthPoint[]> {
    const legalYear = await this.legalExpenses.list({ year, limit: 5000 });
    const points: GananciasMonthPoint[] = [];

    for (let m = 1; m <= 12; m++) {
      const incomeByApt = new Map<string, number>();
      const maintByApt = new Map<string, number>();
      const legalByApt = new Map<string, number>();
      let maintAreasCents = 0;

      for (const r of receiptList) {
        const collected = collectedRentCents(r);
        if (collected <= 0) continue;
        if (r.periodYear !== year || r.periodMonth !== m) continue;
        const tenant = tenantsById.get(r.tenantId);
        if (!tenant?.isActive) continue;
        const key = aptKey(tenant.section, tenant.apartment);
        incomeByApt.set(key, (incomeByApt.get(key) ?? 0) + collected);
      }

      for (const row of maintList) {
        if (!maintenanceInPeriod(row, year, m)) continue;
        const cost = toCents(row.cost);
        if (row.scope === "area" || row.scope === "infrastructure") {
          maintAreasCents += cost;
          continue;
        }
        let key: string | null = null;
        if (row.scope === "apartment" && row.section && row.apartment) {
          key = aptKey(row.section, row.apartment);
        } else if (row.scope === "tenant" && row.tenantId) {
          const tenant = tenantsById.get(row.tenantId);
          if (tenant) key = aptKey(tenant.section, tenant.apartment);
        }
        if (!key) continue;
        maintByApt.set(key, (maintByApt.get(key) ?? 0) + cost);
      }

      for (const e of legalYear) {
        const d = new Date(e.expenseDate + "T12:00:00");
        if (d.getFullYear() !== year || d.getMonth() + 1 !== m) continue;
        const tenant = tenantsById.get(e.tenantId);
        if (!tenant?.isActive) continue;
        const key = aptKey(tenant.section, tenant.apartment);
        legalByApt.set(key, (legalByApt.get(key) ?? 0) + toCents(e.amount));
      }

      const activeKeys = new Set(
        tenantList
          .filter((t) => t.isActive)
          .map((t) => aptKey(t.section, t.apartment)),
      );
      let incomeCents = 0;
      let maintAptsCents = 0;
      let legalCents = 0;
      const keys = new Set([
        ...incomeByApt.keys(),
        ...maintByApt.keys(),
        ...legalByApt.keys(),
      ]);
      for (const key of keys) {
        if (activeKeys.has(key)) {
          incomeCents += incomeByApt.get(key) ?? 0;
          legalCents += legalByApt.get(key) ?? 0;
        }
        // Orphan/vacant apt maintenance still counts as egreso.
        maintAptsCents += maintByApt.get(key) ?? 0;
      }

      const salariesCents = salariesCentsForPeriod(employeeList, year, m, 1);
      const structure = buildStructureMoney({
        incomeCents,
        maintAptsCents,
        maintAreasCents,
        legalCents,
        salariesCents,
      });
      points.push({
        month: m,
        income: structure.income,
        maintApts: structure.maintApts,
        maintAreas: structure.maintAreas,
        legal: structure.legal,
        salaries: structure.salaries,
        egresos: structure.egresos,
        net: structure.net,
        gain: structure.gain,
        faltante: structure.faltante,
      });
    }

    return points;
  }
}
