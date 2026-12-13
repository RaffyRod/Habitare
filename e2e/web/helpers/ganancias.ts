import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { ADMIN_PASS, ADMIN_USER } from "./auth";

const API = "http://127.0.0.1:8787";

export type GananciasStructure = {
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries?: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

export type GananciasMonthPoint = {
  month: number;
  income: number;
  egresos: number;
  gain: number;
  faltante: number;
  maintApts?: number;
  maintAreas?: number;
  legal?: number;
};

export type GananciasAptRow = {
  key: string;
  section: string;
  apartment: string;
  tenantName: string;
  tenantId?: string | null;
  isActive?: boolean;
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  net: number;
  gain: number;
  faltante: number;
};

export type GananciasReport = {
  year: number;
  month: number | null;
  mode: "month" | "year";
  rentPending?: number;
  structure: GananciasStructure;
  apartments: GananciasAptRow[];
  monthly: GananciasMonthPoint[];
};

/** Mirrors app `formatRd` for exact UI text asserts. */
export function formatRd(amount: number): string {
  return `RD$\u00A0${amount.toLocaleString("es-DO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function toCents(amount: number): number {
  return Math.round(amount * 100);
}

/**
 * Admin JWT for API seeding.
 */
export async function loginApi(request: APIRequestContext): Promise<string> {
  const login = await request.post(`${API}/api/auth/login`, {
    data: { username: ADMIN_USER, password: ADMIN_PASS },
  });
  expect(login.ok()).toBeTruthy();
  const body = (await login.json()) as { token: string };
  return body.token;
}

/**
 * Fetches live Ganancias report for year/month (month null = year mode).
 */
export async function fetchGanancias(
  request: APIRequestContext,
  token: string,
  year: number,
  month: number | null,
): Promise<GananciasReport> {
  const params = new URLSearchParams({ year: String(year) });
  if (month != null) params.set("month", String(month));
  const res = await request.get(`${API}/api/ganancias?${params}`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.ok()).toBeTruthy();
  return (await res.json()) as GananciasReport;
}

export type SeededLedger = {
  token: string;
  year: number;
  month: number;
  tenantId: string;
  section: string;
  apartment: string;
  tenantName: string;
  income: number;
  legal: number;
  maintApt: number;
  maintArea: number;
  before: GananciasReport;
  after: GananciasReport;
};

/**
 * Seeds known income + egresos for a period and returns before/after reports.
 */
export async function seedExactLedger(
  request: APIRequestContext,
  opts?: { year?: number; month?: number },
): Promise<SeededLedger> {
  const token = await loginApi(request);
  const now = new Date();
  const year = opts?.year ?? now.getFullYear();
  const month = opts?.month ?? 2;
  const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
  const section = "G";
  /** Full stamp — 3-digit suffixes collide across suite runs. */
  const apartment = `E${stamp.slice(-6).toUpperCase()}`;
  const tenantName = `E2E Ganancias ${stamp}`;
  const income = 25_000.5;
  const legal = 1_500.25;
  const maintApt = 800.1;
  const maintArea = 400;
  const isoDay = `${year}-${String(month).padStart(2, "0")}-15`;

  const before = await fetchGanancias(request, token, year, month);

  const created = await request.post(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      section,
      apartment,
      fullName: tenantName,
      phone: null,
      rentAmount: income,
      paymentDay: 5,
      contractExpiresOn: null,
      rentStartsOn: `${year}-${String(month).padStart(2, "0")}-01`,
    },
  });
  expect(created.ok()).toBeTruthy();
  const tenant = (await created.json()) as { id: string };

  const receipt = await request.post(`${API}/api/receipts`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      tenantId: tenant.id,
      type: "alquiler",
      issueDate: isoDay,
      periodYear: year,
      periodMonth: month,
      amount: income,
      status: "pagado",
    },
  });
  expect(
    receipt.ok(),
    `seed receipt failed: ${receipt.status()} ${await receipt.text()}`,
  ).toBeTruthy();

  const legalRes = await request.post(`${API}/api/legal-expenses`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      tenantId: tenant.id,
      kind: "abogado",
      detail: `E2E legal ${stamp}`,
      amount: legal,
      expenseDate: isoDay,
      status: "pagado",
    },
  });
  expect(legalRes.ok()).toBeTruthy();

  const maintAptRes = await request.post(`${API}/api/maintenance`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: `E2E mant apt ${stamp}`,
      cost: maintApt,
      scope: "apartment",
      section,
      apartment,
      periodKind: "month",
      periodYear: year,
      periodMonth: month,
      performedOn: isoDay,
      status: "done",
    },
  });
  expect(maintAptRes.ok()).toBeTruthy();

  const maintAreaRes = await request.post(`${API}/api/maintenance`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      title: `E2E mant area ${stamp}`,
      cost: maintArea,
      scope: "area",
      areaName: `Lobby E2E ${stamp}`,
      periodKind: "month",
      periodYear: year,
      periodMonth: month,
      performedOn: isoDay,
      status: "done",
    },
  });
  expect(maintAreaRes.ok()).toBeTruthy();

  const after = await fetchGanancias(request, token, year, month);

  return {
    token,
    year,
    month,
    tenantId: tenant.id,
    section,
    apartment,
    tenantName,
    income,
    legal,
    maintApt,
    maintArea,
    before,
    after,
  };
}

const MONTHS_ES_SHORT = [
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

/**
 * Selects year/month via the shared Dashboard period calendar on Ganancias.
 */
export async function selectGananciasPeriod(
  page: Page,
  year: number,
  month: number,
): Promise<void> {
  await page.getByRole("tab", { name: "Mes", exact: true }).click();
  const meta = page.getByTestId("ganancias-period-meta");
  await expect(meta).toBeVisible();
  await meta.getByTestId("dashboard-period-label").click();
  await page.getByRole("option", { name: String(year) }).click();
  const short = MONTHS_ES_SHORT[month - 1]!;
  await page.getByRole("button", { name: short, exact: true }).click();
  await expect(page.getByTestId("ganancias-trio")).toBeVisible();
}

/**
 * Forces a fresh month fetch (avoids stale in-flight year responses).
 */
export async function reloadGananciasPeriod(
  page: Page,
  year: number,
  month: number,
  expectedIncome: number,
): Promise<void> {
  await page.getByRole("tab", { name: "Año entero" }).click();
  await expect(page.getByTestId("ganancias-period-meta")).toHaveCount(0);
  await selectGananciasPeriod(page, year, month);
  await expect(page.getByTestId("ganancias-income")).toHaveAttribute(
    "data-value",
    expectedIncome.toFixed(2),
  );
}

/**
 * Asserts hero + egresos rows match report structure exactly.
 * Pending-rent hero uses sum of active apartment faltante (not expense-gap).
 */
export async function expectStructureOnPage(
  page: Page,
  structure: GananciasStructure,
  apartments: GananciasAptRow[] = [],
): Promise<void> {
  const money = (n: number) => n.toFixed(2);
  await expect(page.getByTestId("ganancias-income")).toHaveAttribute(
    "data-value",
    money(structure.income),
  );
  await expect(page.getByTestId("ganancias-income")).toHaveText(
    new RegExp(`Cobrado:\\s*${escapeRegExp(formatRd(structure.income))}`),
  );
  await expect(page.getByTestId("ganancias-gain")).toHaveAttribute(
    "data-value",
    money(structure.gain),
  );
  await expect(page.getByTestId("ganancias-gain")).toHaveText(
    formatRd(structure.gain),
  );
  await expect(page.getByTestId("ganancias-egresos")).toHaveAttribute(
    "data-value",
    money(structure.egresos),
  );
  await expect(page.getByTestId("ganancias-egresos")).toHaveText(
    formatRd(structure.egresos),
  );
  await expect(page.getByTestId("ganancias-maint-apts")).toHaveAttribute(
    "data-value",
    money(structure.maintApts),
  );
  await expect(page.getByTestId("ganancias-maint-apts")).toHaveText(
    formatRd(structure.maintApts),
  );
  await expect(page.getByTestId("ganancias-maint-areas")).toHaveAttribute(
    "data-value",
    money(structure.maintAreas),
  );
  await expect(page.getByTestId("ganancias-maint-areas")).toHaveText(
    formatRd(structure.maintAreas),
  );
  await expect(page.getByTestId("ganancias-legal")).toHaveAttribute(
    "data-value",
    money(structure.legal),
  );
  await expect(page.getByTestId("ganancias-legal")).toHaveText(
    formatRd(structure.legal),
  );
  const rentPending =
    apartments.length > 0
      ? apartments
          .filter(
            (row) =>
              (row as GananciasAptRow & { isActive?: boolean }).isActive !==
              false,
          )
          .reduce((sum, row) => sum + row.faltante, 0)
      : Number(
          (structure as GananciasStructure & { rentPending?: number })
            .rentPending ?? NaN,
        );
  const pendingValue = Number.isFinite(rentPending)
    ? rentPending
    : apartments
        .filter(
          (row) =>
            (row as GananciasAptRow & { isActive?: boolean }).isActive !==
            false,
        )
        .reduce((sum, row) => sum + row.faltante, 0);
  await expect(page.getByTestId("ganancias-faltante")).toHaveAttribute(
    "data-value",
    money(pendingValue),
  );
  await expect(page.getByTestId("ganancias-faltante")).toHaveText(
    formatRd(pendingValue),
  );
}

/**
 * Asserts chart has 12 months and bar values match monthly series.
 */
export async function expectChartMatchesMonthly(
  page: Page,
  monthly: GananciasMonthPoint[],
): Promise<void> {
  await expect(page.getByTestId("ganancias-chart")).toBeVisible();
  await expect(page.getByTestId("ganancias-chart-legend")).toContainText(
    "Cobrado",
  );
  await expect(page.getByTestId("ganancias-chart-legend")).toContainText(
    "Egresos",
  );
  await expect(page.getByTestId("ganancias-chart-grid")).toBeVisible();

  expect(monthly).toHaveLength(12);
  for (const point of monthly) {
    const col = page.getByTestId(`ganancias-chart-month-${point.month}`);
    await expect(col).toBeVisible();
    await expect(
      page.getByTestId(`ganancias-bar-income-${point.month}`),
    ).toHaveAttribute("data-value", point.income.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-bar-egresos-${point.month}`),
    ).toHaveAttribute("data-value", point.egresos.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-bar-gain-${point.month}`),
    ).toHaveAttribute("data-value", point.gain.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-bar-faltante-${point.month}`),
    ).toHaveAttribute("data-value", point.faltante.toFixed(2));
  }
}

function escapeRegExp(value: string): string {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * Excel-style APTO filter: open menu, keep only rows matching query text.
 */
export async function filterGananciasAptsByText(
  page: Page,
  query: string,
): Promise<void> {
  await page.getByTestId("ganancias-apt-filter").click();
  const menu = page.getByTestId("ganancias-apt-filter-menu");
  await expect(menu).toBeVisible();
  await page.getByTestId("ganancias-apt-filter-search").fill(query);
  const all = page.getByTestId("ganancias-apt-filter-all");
  if (await all.isChecked()) {
    await all.click({ force: true });
  }
  const option = menu.locator("li input[type='checkbox']").first();
  await expect(option).toBeAttached();
  if (!(await option.isChecked())) {
    await option.click({ force: true });
  }
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
}

/**
 * Clears Excel-style APTO filter selection (show none).
 */
export async function clearGananciasAptFilter(page: Page): Promise<void> {
  await page.getByTestId("ganancias-apt-filter").click();
  const menu = page.getByTestId("ganancias-apt-filter-menu");
  await expect(menu).toBeVisible();
  const all = page.getByTestId("ganancias-apt-filter-all");
  if (!(await all.isChecked())) {
    await all.click({ force: true });
  }
  await all.click({ force: true });
  await page.keyboard.press("Escape");
  await expect(menu).toHaveCount(0);
}
