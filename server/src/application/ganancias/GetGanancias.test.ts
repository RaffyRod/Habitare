import { describe, expect, it } from "vitest";
import { ForbiddenError } from "../../domain/errors.js";
import type {
  CreateLegalExpenseInput,
  LegalExpense,
  LegalExpenseRepository,
  ListLegalExpensesFilter,
  UpdateLegalExpenseInput,
} from "../../domain/legalExpense.js";
import type {
  CreateMaintenanceReportInput,
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type {
  CreateReceiptInput,
  Receipt,
  ReceiptRepository,
  UpdateReceiptInput,
} from "../../domain/receipt.js";
import type {
  CreateTenantInput,
  DeactivateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type {
  Employee,
  EmployeeRepository,
  ListEmployeesFilter,
} from "../../domain/employee.js";
import type {
  GananciasPeriodSnapshot,
  GananciasSnapshotRepository,
  UpsertGananciasPeriodInput,
} from "../../domain/gananciasSnapshot.js";
import type {
  CreateTenantRentRateInput,
  TenantRentRate,
  TenantRentRateRepository,
} from "../../domain/tenantRentRate.js";
import { toCents } from "../../domain/gananciasMath.js";
import { GetGanancias } from "./GetGanancias.js";

const tenantA: Tenant = {
  id: "t-a",
  section: "A",
  apartment: "1A",
  fullName: "Ana Pérez",
  phone: null,
  email: null,
  rentAmount: 10_000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const tenantB: Tenant = {
  ...tenantA,
  id: "t-b",
  section: "B",
  apartment: "2B",
  fullName: "Bruno Díaz",
  rentAmount: 12_000,
};

class MemoryTenants implements TenantRepository {
  constructor(private readonly rows: Tenant[]) {}
  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((t) => t.id === id) ?? null;
  }
  async findBySectionApartment() {
    return null;
  }
  async create(_input: CreateTenantInput): Promise<Tenant> {
    throw new Error("not used");
  }
  async update() {
    return null;
  }
  async deactivate(_id: string, _input: DeactivateTenantInput) {
    return null;
  }
  async reactivate(_id: string) {
    return null;
  }
}

class MemoryReceipts implements ReceiptRepository {
  constructor(private readonly rows: Receipt[]) {}
  async list() {
    return [...this.rows];
  }
  async countByTenantId() {
    return 0;
  }
  async findById() {
    return null;
  }
  async findByNumber() {
    return null;
  }
  async findByTenantAndNumber() {
    return null;
  }
  async findByTenantPeriod() {
    return null;
  }
  async create(_input: CreateReceiptInput): Promise<Receipt> {
    throw new Error("not used");
  }
  async update(_id: string, _input: UpdateReceiptInput) {
    return null;
  }
  async listPeriods() {
    const seen = new Set<string>();
    const out: { year: number; month: number }[] = [];
    for (const r of this.rows) {
      const key = `${r.periodYear}-${r.periodMonth}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ year: r.periodYear, month: r.periodMonth });
    }
    return out;
  }
}

class MemoryMaintenance implements MaintenanceRepository {
  constructor(private readonly rows: MaintenanceReport[]) {}
  async list(filter?: ListMaintenanceFilter) {
    let rows = [...this.rows];
    if (filter?.periodYear != null) {
      rows = rows.filter((r) => r.periodYear === filter.periodYear);
    }
    return rows.slice(0, filter?.limit ?? 5000);
  }
  async create(
    _input: CreateMaintenanceReportInput,
  ): Promise<MaintenanceReport> {
    throw new Error("not used");
  }
  async findById() {
    return null;
  }
  async update() {
    return null;
  }
  async delete() {
    return false;
  }
  async addEvent(input: {
    maintenanceId: string;
    eventType:
      "created" | "status_changed" | "category_changed" | "updated" | "note";
    summary: string;
    fromValue?: string | null;
    toValue?: string | null;
    actorUserId?: string | null;
    actorUsername?: string | null;
  }) {
    return {
      id: crypto.randomUUID(),
      maintenanceId: input.maintenanceId,
      eventType: input.eventType,
      summary: input.summary,
      fromValue: input.fromValue ?? null,
      toValue: input.toValue ?? null,
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      createdAt: new Date(),
    };
  }
  async listEvents() {
    return [];
  }
}

class MemoryLegal implements LegalExpenseRepository {
  constructor(private readonly rows: LegalExpense[]) {}
  async list(filter?: ListLegalExpensesFilter) {
    let rows = [...this.rows];
    if (filter?.year != null) {
      rows = rows.filter((e) => e.expenseDate.startsWith(String(filter.year)));
    }
    if (filter?.month != null) {
      const mm = String(filter.month).padStart(2, "0");
      rows = rows.filter((e) => e.expenseDate.slice(5, 7) === mm);
    }
    return rows.slice(0, filter?.limit ?? 5000);
  }
  async create(_input: CreateLegalExpenseInput): Promise<LegalExpense> {
    throw new Error("not used");
  }
  async update(_id: string, _input: UpdateLegalExpenseInput) {
    return null;
  }
  async findById() {
    return null;
  }
  async delete() {
    return false;
  }
}

function receipt(
  partial: Pick<Receipt, "tenantId" | "amount" | "periodMonth" | "status"> &
    Partial<Receipt>,
): Receipt {
  return {
    id: crypto.randomUUID(),
    number: `R-${Math.random()}`,
    type: "alquiler",
    issueDate: "2026-03-01",
    periodYear: 2026,
    filePath: null,
    isHistoric: false,
    details: null,
    createdByUserId: null,
    createdAt: new Date(),
    ...partial,
  };
}

function maint(
  partial: Pick<
    MaintenanceReport,
    "cost" | "scope" | "periodMonth" | "section" | "apartment" | "tenantId"
  > &
    Partial<MaintenanceReport>,
): MaintenanceReport {
  return {
    id: crypto.randomUUID(),
    title: "Gasto",
    description: null,
    areaName: null,
    periodKind: "month",
    periodYear: 2026,
    periodWeek: null,
    performedOn: "2026-03-10",
    status: "done",
    category: "general",
    boardOrder: 0,
    createdByUserId: null,
    createdByUsername: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...partial,
  };
}

function legal(
  partial: Pick<LegalExpense, "tenantId" | "amount" | "expenseDate"> &
    Partial<LegalExpense>,
): LegalExpense {
  return {
    id: crypto.randomUUID(),
    kind: "abogado",
    detail: "Honorarios",
    notes: null,
    status: "pagado",
    createdByUserId: null,
    createdAt: new Date(),
    updatedAt: new Date(),
    ...partial,
  };
}

class MemoryEmployees implements EmployeeRepository {
  constructor(private readonly rows: Employee[] = []) {}
  async list(filter: ListEmployeesFilter = {}) {
    const rows = filter.activeOnly
      ? this.rows.filter((e) => e.isActive)
      : [...this.rows];
    return rows.slice(0, filter.limit ?? 2000);
  }
  async findById(id: string) {
    return this.rows.find((e) => e.id === id) ?? null;
  }
  async create(): Promise<Employee> {
    throw new Error("not used");
  }
  async update() {
    return null;
  }
  async delete() {
    return false;
  }
}

describe("GetGanancias", () => {
  const receipts: Receipt[] = [
    receipt({
      tenantId: tenantA.id,
      amount: 10_000.1,
      periodMonth: 3,
      status: "pagado",
    }),
    receipt({
      tenantId: tenantB.id,
      amount: 12_000.2,
      periodMonth: 3,
      status: "parcial",
      details: { cobro: { partialAmount: 12_000.2 } },
    }),
    receipt({
      tenantId: tenantA.id,
      amount: 9_999,
      periodMonth: 2,
      status: "pagado",
    }),
    receipt({
      tenantId: tenantA.id,
      amount: 500,
      periodMonth: 3,
      status: "pendiente",
      type: "alquiler",
    }),
  ];

  const maintenance: MaintenanceReport[] = [
    maint({
      cost: 1_100.3,
      scope: "apartment",
      section: "A",
      apartment: "1A",
      tenantId: null,
      periodMonth: 3,
    }),
    maint({
      cost: 2_200.4,
      scope: "area",
      section: null,
      apartment: null,
      tenantId: null,
      periodMonth: 3,
      areaName: "Lobby",
    }),
    maint({
      cost: 999,
      scope: "apartment",
      section: "A",
      apartment: "1A",
      tenantId: null,
      periodMonth: 3,
      status: "archived",
    }),
  ];

  const legales: LegalExpense[] = [
    legal({
      tenantId: tenantA.id,
      amount: 850.05,
      expenseDate: "2026-03-15",
    }),
    legal({
      tenantId: tenantB.id,
      amount: 100,
      expenseDate: "2026-02-01",
    }),
  ];

  function useCase(employees: Employee[] = []) {
    return new GetGanancias(
      new MemoryTenants([tenantA, tenantB]),
      new MemoryReceipts(receipts),
      new MemoryMaintenance(maintenance),
      new MemoryLegal(legales),
      new MemoryEmployees(employees),
    );
  }

  it("deducts employee salaries by hire/leave overlap in the month", async () => {
    const staff: Employee[] = [
      {
        id: "e1",
        fullName: "Juan",
        roleTitle: "Portero",
        salaryAmount: 18_000,
        payFrequency: "monthly",
        workSchedule: "mon_fri",
        isActive: true,
        hiredOn: "2026-01-01",
        leftOn: null,
        notes: null,
        createdByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
      {
        id: "e2",
        fullName: "Inactivo",
        roleTitle: "Extra",
        salaryAmount: 50_000,
        payFrequency: "monthly",
        workSchedule: "mon_fri",
        isActive: false,
        hiredOn: "2025-01-01",
        leftOn: "2026-02-15",
        notes: null,
        createdByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const report = await useCase(staff).execute("admin", [], {
      year: 2026,
      month: 3,
    });
    expect(toCents(report.structure.salaries)).toBe(toCents(18_000));
    const base =
      toCents(1_100.3) + toCents(2_200.4) + toCents(850.05) + toCents(18_000);
    expect(toCents(report.structure.egresos)).toBe(base);
  });

  it("aggregates month income/egresos with cent-safe identity", async () => {
    const report = await useCase().execute("admin", [], {
      year: 2026,
      month: 3,
    });

    expect(report.mode).toBe("month");
    expect(report.month).toBe(3);
    expect(report.formula).toMatch(/Alquiler cobrado/);

    const income = 10_000.1 + 12_000.2;
    const maintApts = 1_100.3;
    const maintAreas = 2_200.4;
    const legalTotal = 850.05;
    const egresos = maintApts + maintAreas + legalTotal;

    expect(toCents(report.structure.income)).toBe(toCents(income));
    expect(toCents(report.structure.maintApts)).toBe(toCents(maintApts));
    expect(toCents(report.structure.maintAreas)).toBe(toCents(maintAreas));
    expect(toCents(report.structure.legal)).toBe(toCents(legalTotal));
    expect(toCents(report.structure.egresos)).toBe(toCents(egresos));
    expect(toCents(report.structure.net)).toBe(
      toCents(report.structure.income) - toCents(report.structure.egresos),
    );
    expect(toCents(report.structure.income - report.structure.egresos)).toBe(
      toCents(report.structure.net),
    );
  });

  it("keeps per-apartment net = income − legales − mant", async () => {
    const report = await useCase().execute("admin", [], {
      year: 2026,
      month: 3,
    });
    const aptA = report.apartments.find((r) => r.key === "A|1A");
    expect(aptA).toBeTruthy();
    expect(toCents(aptA!.net)).toBe(
      toCents(aptA!.income) - toCents(aptA!.legal) - toCents(aptA!.maint),
    );
    expect(toCents(aptA!.income)).toBe(toCents(10_000.1));
    expect(toCents(aptA!.maint)).toBe(toCents(1_100.3));
    expect(toCents(aptA!.legal)).toBe(toCents(850.05));
  });

  it("year mode labels formula lead and ignores other months for structure", async () => {
    const report = await useCase().execute("admin", [], {
      year: 2026,
      month: null,
    });
    expect(report.mode).toBe("year");
    expect(report.formulaLead).toBe("Valores de los 12 meses");
    expect(report.monthly).toHaveLength(12);
    expect(toCents(report.structure.income)).toBe(
      toCents(10_000.1 + 12_000.2 + 9_999),
    );
    expect(toCents(report.structure.legal)).toBe(toCents(850.05 + 100));
  });

  it("forbids operators without pages.ganancias", async () => {
    await expect(
      useCase().execute("operator", ["pages.dashboard"], {
        year: 2026,
        month: 3,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows subadmin when pages.ganancias is granted", async () => {
    const report = await useCase().execute("subadmin", ["pages.ganancias"], {
      year: 2026,
      month: 3,
    });
    expect(report.structure.income).toBeGreaterThan(0);
  });

  it("ignores parcial alquiler without recorded abono amount", async () => {
    const uc = new GetGanancias(
      new MemoryTenants([tenantA, tenantB]),
      new MemoryReceipts([
        receipt({
          tenantId: tenantA.id,
          amount: 10_000,
          periodMonth: 3,
          status: "pagado",
        }),
        receipt({
          tenantId: tenantB.id,
          amount: 12_000,
          periodMonth: 3,
          status: "parcial",
        }),
      ]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
    );
    const report = await uc.execute("admin", [], { year: 2026, month: 3 });
    expect(toCents(report.structure.income)).toBe(toCents(10_000));
  });

  it("future calendar month accrues no expected rent or salaries", async () => {
    const staff: Employee[] = [
      {
        id: "e-future",
        fullName: "Staff",
        roleTitle: "Guard",
        salaryAmount: 18_000,
        payFrequency: "monthly",
        workSchedule: "mon_fri",
        isActive: true,
        hiredOn: "2020-01-01",
        leftOn: null,
        notes: null,
        createdByUserId: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ];
    const uc = new GetGanancias(
      new MemoryTenants([tenantA, tenantB]),
      new MemoryReceipts([]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(staff),
    );
    const report = await uc.execute("admin", [], { year: 2099, month: 1 });
    expect(toCents(report.structure.salaries)).toBe(0);
    expect(toCents(report.structure.faltante)).toBe(0);
    expect(report.apartments.every((r) => r.faltante === 0)).toBe(true);
  });

  it("omits active tenants with future rentStartsOn and no activity", async () => {
    const future: Tenant = {
      ...tenantA,
      id: "t-future",
      section: "Z",
      apartment: "9Z",
      fullName: "Futuro",
      rentStartsOn: "2027-06-01",
    };
    const uc = new GetGanancias(
      new MemoryTenants([tenantA, future]),
      new MemoryReceipts([
        receipt({
          tenantId: tenantA.id,
          amount: 10_000,
          periodMonth: 3,
          status: "pagado",
        }),
      ]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
    );
    const report = await uc.execute("admin", [], { year: 2026, month: 3 });
    expect(report.apartments.find((r) => r.key === "Z|9Z")).toBeUndefined();
    expect(report.apartments.find((r) => r.key === "A|1A")).toBeTruthy();
  });

  it("excludes inactive tenant cobrado from structure but keeps the row", async () => {
    const inactiveB: Tenant = {
      ...tenantB,
      isActive: false,
      inactiveFrom: "2026-02-01",
    };
    const uc = new GetGanancias(
      new MemoryTenants([tenantA, inactiveB]),
      new MemoryReceipts([
        receipt({
          tenantId: tenantA.id,
          amount: 10_000,
          periodMonth: 3,
          status: "pagado",
        }),
        receipt({
          tenantId: inactiveB.id,
          amount: 12_000,
          periodMonth: 3,
          status: "pagado",
        }),
      ]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
    );
    const report = await uc.execute("admin", [], { year: 2026, month: 3 });
    expect(toCents(report.structure.income)).toBe(toCents(10_000));
    const rowB = report.apartments.find((r) => r.key === "B|2B");
    expect(rowB?.isActive).toBe(false);
    expect(toCents(rowB?.income ?? 0)).toBe(toCents(12_000));
  });

  it("does not credit successor tenant with prior occupant cobrado on same unit", async () => {
    const prior: Tenant = {
      ...tenantA,
      id: "t-prior",
      isActive: false,
      inactiveFrom: "2026-02-01",
      rentAmount: 9_000,
    };
    const successor: Tenant = {
      ...tenantA,
      id: "t-new",
      rentAmount: 10_000,
      rentStartsOn: "2026-03-01",
    };
    const report = await new GetGanancias(
      new MemoryTenants([prior, successor]),
      new MemoryReceipts([
        receipt({
          tenantId: prior.id,
          amount: 9_000,
          periodMonth: 3,
          status: "pagado",
        }),
      ]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
    ).execute("admin", [], { year: 2026, month: 3 });

    const row = report.apartments.find((r) => r.key === "A|1A");
    expect(row?.tenantId).toBe(successor.id);
    expect(row?.isActive).toBe(true);
    expect(toCents(row?.income ?? -1)).toBe(0);
    expect(toCents(row?.faltante ?? 0)).toBe(toCents(10_000));
    expect(toCents(report.structure.income)).toBe(0);
    expect(toCents(report.rentPending)).toBe(toCents(10_000));
  });

  it("keeps year structure net equal to sum of monthly nets", async () => {
    const withYearMaint: MaintenanceReport[] = [
      ...maintenance,
      maint({
        cost: 3_000,
        scope: "area",
        section: null,
        apartment: null,
        tenantId: null,
        periodMonth: null,
        periodKind: "year",
        performedOn: "2026-06-15",
        areaName: "Fachada",
      }),
    ];
    const report = await new GetGanancias(
      new MemoryTenants([tenantA, tenantB]),
      new MemoryReceipts(receipts),
      new MemoryMaintenance(withYearMaint),
      new MemoryLegal(legales),
      new MemoryEmployees(),
    ).execute("admin", [], { year: 2026, month: null });

    const monthlyNetCents = report.monthly.reduce(
      (s, p) => s + toCents(p.net),
      0,
    );
    expect(monthlyNetCents).toBe(toCents(report.structure.net));
    expect(toCents(report.monthly[5]!.egresos)).toBeGreaterThanOrEqual(
      toCents(3_000),
    );
  });

  it("refreshAfterMoneyMove persists month and year snapshots", async () => {
    const upserts: UpsertGananciasPeriodInput[] = [];
    const snapshots: GananciasSnapshotRepository = {
      async upsertPeriod(input) {
        upserts.push(input);
        return {
          id: `${input.periodYear}-${input.periodMonth}`,
          periodYear: input.periodYear,
          periodMonth: input.periodMonth,
          income: input.income,
          maintApts: input.maintApts,
          maintAreas: input.maintAreas,
          legal: input.legal,
          salaries: input.salaries,
          egresos: input.egresos,
          gain: input.gain,
          faltante: input.faltante,
          computedAt: new Date(),
        } satisfies GananciasPeriodSnapshot;
      },
      async findPeriod() {
        return null;
      },
      async listApts() {
        return [];
      },
    };

    const uc = new GetGanancias(
      new MemoryTenants([tenantA, tenantB]),
      new MemoryReceipts(receipts),
      new MemoryMaintenance(maintenance),
      new MemoryLegal(legales),
      new MemoryEmployees(),
      snapshots,
    );

    await uc.refreshAfterMoneyMove(2026, 3);

    const monthSnap = upserts.find(
      (u) => u.periodYear === 2026 && u.periodMonth === 3,
    );
    const yearSnap = upserts.find(
      (u) => u.periodYear === 2026 && u.periodMonth === 0,
    );
    expect(monthSnap).toBeTruthy();
    expect(yearSnap).toBeTruthy();
    expect(toCents(monthSnap!.income)).toBe(toCents(10_000.1 + 12_000.2));
    expect(monthSnap!.income).toBeGreaterThan(0);
  });

  it("uses versioned rent rates so past months keep the prior amount", async () => {
    const tenant = {
      ...tenantA,
      rentAmount: 15_000,
      // Occupancy since 2025 — rates only change the amount over time.
      rentStartsOn: "2025-01-01",
      paymentDay: 5,
    };
    const rates: TenantRentRate[] = [
      {
        id: "r1",
        tenantId: tenant.id,
        amount: 10_000,
        effectiveFrom: "2025-01-01",
        createdAt: new Date(),
        createdByUserId: null,
      },
      {
        id: "r2",
        tenantId: tenant.id,
        amount: 15_000,
        effectiveFrom: "2026-06-01",
        createdAt: new Date(),
        createdByUserId: "admin-1",
      },
    ];
    const rentRates: TenantRentRateRepository = {
      async listByTenantId(id) {
        return rates.filter((r) => r.tenantId === id);
      },
      async listByTenantIds(ids) {
        return rates.filter((r) => ids.includes(r.tenantId));
      },
      async create(_input: CreateTenantRentRateInput) {
        throw new Error("not used");
      },
      async updateAmount() {
        throw new Error("not used");
      },
    };
    const uc = new GetGanancias(
      new MemoryTenants([tenant]),
      new MemoryReceipts([]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
      null,
      rentRates,
    );

    const march = await uc.execute("admin", [], { year: 2026, month: 3 });
    const aptMar = march.apartments.find((r) => r.key === "A|1A");
    expect(aptMar).toBeTruthy();
    expect(toCents(aptMar!.faltante)).toBe(toCents(10_000));
    expect(toCents(march.rentPending)).toBe(toCents(10_000));

    const june = await uc.execute("admin", [], { year: 2026, month: 6 });
    const aptJun = june.apartments.find((r) => r.key === "A|1A");
    expect(aptJun).toBeTruthy();
    expect(toCents(aptJun!.faltante)).toBe(toCents(15_000));
    expect(toCents(june.rentPending)).toBe(toCents(15_000));
  });

  it("null rentStartsOn floors at createdAt (SSOT with CreateReceipt)", async () => {
    const tenant = {
      ...tenantA,
      rentAmount: 9_000,
      rentStartsOn: null,
      paymentDay: 5,
      createdAt: new Date("2026-12-06T12:00:00.000Z"),
    };
    const rates: TenantRentRate[] = [
      {
        id: "r-late",
        tenantId: tenant.id,
        amount: 9_000,
        effectiveFrom: "2026-12-06",
        createdAt: new Date(),
        createdByUserId: null,
      },
    ];
    const rentRates: TenantRentRateRepository = {
      async listByTenantId(id) {
        return rates.filter((r) => r.tenantId === id);
      },
      async listByTenantIds(ids) {
        return rates.filter((r) => ids.includes(r.tenantId));
      },
      async create(_input: CreateTenantRentRateInput) {
        throw new Error("not used");
      },
      async updateAmount() {
        throw new Error("not used");
      },
    };
    const report = await new GetGanancias(
      new MemoryTenants([tenant]),
      new MemoryReceipts([]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
      null,
      rentRates,
    ).execute("admin", [], { year: 2026, month: 11 });

    // Alta in December → November is not owed (cannot create receipt either).
    expect(toCents(report.rentPending)).toBe(0);
    expect(report.apartments.find((r) => r.key === "A|1A")).toBeUndefined();
  });

  it("counts expected rent when rates start after rentStartsOn (fallback amount)", async () => {
    const tenant = {
      ...tenantA,
      rentAmount: 9_000,
      rentStartsOn: "2026-01-01",
      paymentDay: 5,
      createdAt: new Date("2026-12-06T12:00:00.000Z"),
    };
    const rates: TenantRentRate[] = [
      {
        id: "r-late",
        tenantId: tenant.id,
        amount: 9_000,
        effectiveFrom: "2026-12-06",
        createdAt: new Date(),
        createdByUserId: null,
      },
    ];
    const rentRates: TenantRentRateRepository = {
      async listByTenantId(id) {
        return rates.filter((r) => r.tenantId === id);
      },
      async listByTenantIds(ids) {
        return rates.filter((r) => ids.includes(r.tenantId));
      },
      async create(_input: CreateTenantRentRateInput) {
        throw new Error("not used");
      },
      async updateAmount() {
        throw new Error("not used");
      },
    };
    const report = await new GetGanancias(
      new MemoryTenants([tenant]),
      new MemoryReceipts([]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
      null,
      rentRates,
    ).execute("admin", [], { year: 2026, month: 11 });

    expect(toCents(report.rentPending)).toBe(toCents(9_000));
    expect(report.apartments.find((r) => r.key === "A|1A")?.faltante).toBe(
      9_000,
    );
  });

  it("sums Falta por cobrar across several unpaid active apartments", async () => {
    const occupancy = {
      rentStartsOn: "2026-01-01",
      createdAt: new Date("2026-01-01T12:00:00.000Z"),
    };
    const unpaid: Tenant[] = [
      {
        ...tenantA,
        id: "u1",
        apartment: "4A",
        rentAmount: 9_000,
        ...occupancy,
      },
      {
        ...tenantA,
        id: "u2",
        apartment: "5A",
        rentAmount: 11_000,
        ...occupancy,
      },
      {
        ...tenantA,
        id: "u3",
        section: "B",
        apartment: "6B",
        rentAmount: 9_000,
        ...occupancy,
      },
    ];
    const report = await new GetGanancias(
      new MemoryTenants(unpaid),
      new MemoryReceipts([]),
      new MemoryMaintenance([]),
      new MemoryLegal([]),
      new MemoryEmployees(),
    ).execute("admin", [], { year: 2026, month: 11 });

    expect(toCents(report.rentPending)).toBe(toCents(29_000));
    expect(report.apartments.filter((r) => r.faltante > 0)).toHaveLength(3);
  });
});
