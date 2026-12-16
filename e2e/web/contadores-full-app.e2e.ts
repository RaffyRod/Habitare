import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAs, OPERATOR_PASS, OPERATOR_USER } from "./helpers/auth";
import {
  createEdgeLegal,
  createEdgeMaintenance,
  createEdgeMora,
  createEdgeReceipt,
  createEdgeTenant,
  deactivateEdgeTenant,
  edgeStamp,
  findAptRow,
  gananciasMonth,
  loginContadorApi,
  patchEdgeReceipt,
  voidEdgeReceipt,
} from "./helpers/contadores";
import { selectGananciasPeriod, toCents } from "./helpers/ganancias";
import {
  ADMIN_PATHS,
  CHAT_CONTADOR_PERSONAS,
  PATH_LANDMARK,
} from "./helpers/personas";
import { deactivateE2eTenants } from "./helpers/tenants";

type GananciasStructure = {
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

type GananciasApt = {
  isActive: boolean;
  income: number;
  maint: number;
  legal: number;
  faltante: number;
};

type GananciasReport = {
  structure: GananciasStructure;
  apartments: GananciasApt[];
  monthly?: Array<GananciasStructure & { month: number }>;
};

function round2(n: number): number {
  return Math.round(n * 100) / 100;
}

function assertStructureIdentities(s: GananciasStructure, label: string) {
  const egresos = round2(s.maintApts + s.maintAreas + s.legal + s.salaries);
  const net = round2(s.income - s.egresos);
  expect(round2(s.egresos), `${label} egresos`).toBe(egresos);
  expect(round2(s.net), `${label} net`).toBe(net);
  expect(round2(s.gain), `${label} gain`).toBe(Math.max(0, net));
  expect(round2(s.faltante), `${label} deficit`).toBe(Math.max(0, -net));
}

/** Stable past month in the current year for seeded ledger edges. */
function edgePeriod(now = new Date()): { year: number; month: number } {
  const year = now.getFullYear();
  const current = now.getMonth() + 1;
  const month = current === 1 ? 1 : Math.min(4, current - 1);
  return { year, month };
}

test.describe("Contadores seniors · app completa + Contabilidad", () => {
  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  for (const persona of CHAT_CONTADOR_PERSONAS) {
    test(`${persona.username} · recorre 15 rutas admin`, async ({ page }) => {
      await allure.epic("Habitare");
      await allure.feature("Contadores Contabilidad");
      await allure.story(persona.displayName);
      await allure.severity("critical");

      await loginAs(page, persona.username, persona.password);

      for (const path of ADMIN_PATHS) {
        await goTo(page, path);
        await expect(page.getByText(PATH_LANDMARK[path]).first()).toBeVisible({
          timeout: 20_000,
        });
        if (path === "/personal") {
          await expect(
            page.getByRole("heading", {
              name: /Manejo de empleados|Employee management/i,
            }),
          ).toBeVisible();
        }
      }
    });
  }

  test("cont_balanza · identidades structure mes + año", async ({
    page,
    request,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Contadores Contabilidad");
    await allure.story("Balanza");
    await allure.severity("blocker");

    const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: "cont_balanza", password: "cont_balanza123" },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;

    const monthRes = await request.get(
      `http://127.0.0.1:8787/api/ganancias?year=${year}&month=${month}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(monthRes.ok()).toBeTruthy();
    const monthReport = (await monthRes.json()) as GananciasReport;
    assertStructureIdentities(monthReport.structure, "mes");

    const activeIncome = round2(
      monthReport.apartments
        .filter((a) => a.isActive)
        .reduce((sum, a) => sum + a.income, 0),
    );
    expect(activeIncome).toBe(round2(monthReport.structure.income));

    const yearRes = await request.get(
      `http://127.0.0.1:8787/api/ganancias?year=${year}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(yearRes.ok()).toBeTruthy();
    const yearReport = (await yearRes.json()) as GananciasReport;
    assertStructureIdentities(yearReport.structure, "año");

    if (yearReport.monthly?.length) {
      const sumIncome = round2(
        yearReport.monthly.reduce((s, p) => s + p.income, 0),
      );
      expect(sumIncome).toBe(round2(yearReport.structure.income));
    }

    await loginAs(page, "cont_balanza", "cont_balanza123");
    await goTo(page, "/ganancias");
    await expect(
      page.getByRole("heading", { name: /Contabilidad|Accounting/i }),
    ).toBeVisible();
    await expect(page.getByTestId("ganancias-faltante")).toBeVisible();
    const downloadPromise = page.waitForEvent("download");
    await page.getByTestId("ganancias-export-csv").click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(
      /habitare-contabilidad-.*\.csv/i,
    );
  });

  test("cont_renta · mes futuro en ceros", async ({ request }) => {
    const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: "cont_renta", password: "cont_renta123" },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const res = await request.get(
      "http://127.0.0.1:8787/api/ganancias?year=2030&month=6",
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(res.ok()).toBeTruthy();
    const report = (await res.json()) as GananciasReport;
    expect(report.structure.income).toBe(0);
    expect(report.structure.egresos).toBe(0);
    expect(report.structure.salaries).toBe(0);
    const pending = report.apartments
      .filter((a) => a.isActive)
      .reduce((s, a) => s + a.faltante, 0);
    expect(pending).toBe(0);
  });

  test("cont_cruce · income = Σ cobrado alquiler del periodo", async ({
    request,
  }) => {
    const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: "cont_cruce", password: "cont_cruce123" },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const headers = { Authorization: `Bearer ${token}` };

    const g = await request.get(
      `http://127.0.0.1:8787/api/ganancias?year=${year}&month=${month}`,
      { headers },
    );
    expect(g.ok()).toBeTruthy();
    const report = (await g.json()) as GananciasReport;

    const [receiptsRes, tenantsRes] = await Promise.all([
      request.get(
        `http://127.0.0.1:8787/api/receipts?periodYear=${year}&periodMonth=${month}&type=alquiler`,
        { headers },
      ),
      request.get("http://127.0.0.1:8787/api/tenants", { headers }),
    ]);
    expect(receiptsRes.ok()).toBeTruthy();
    expect(tenantsRes.ok()).toBeTruthy();
    const body = (await receiptsRes.json()) as {
      items: Array<{
        tenantId: string;
        status: string;
        amount: number;
        details?: {
          partialAmount?: number;
          cobro?: { partialAmount?: number };
        } | null;
      }>;
    };
    const tenants = (await tenantsRes.json()) as {
      items: Array<{ id: string; isActive: boolean }>;
    };
    const activeIds = new Set(
      tenants.items.filter((t) => t.isActive).map((t) => t.id),
    );

    // Hero income = active tenants only (inactive cobros may still appear in table).
    let collected = 0;
    for (const r of body.items) {
      if (!activeIds.has(r.tenantId)) continue;
      if (r.status === "pagado") {
        collected += Math.round(r.amount * 100);
        continue;
      }
      if (r.status !== "parcial") continue;
      const partial =
        r.details?.cobro?.partialAmount ?? r.details?.partialAmount ?? null;
      if (partial == null || partial <= 0) continue;
      collected += Math.round(Math.min(partial, r.amount) * 100);
    }
    expect(collected / 100).toBe(round2(report.structure.income));
  });

  test("cont_renta · annual billingMonth + rentStartsOn + parcial sin details", async ({
    request,
  }) => {
    await allure.story("Renta recurrencia edges");
    await allure.severity("blocker");

    const auth = await loginContadorApi(request, "cont_renta", "cont_renta123");
    const { year, month: billingMonth } = edgePeriod();
    const offMonth = billingMonth === 12 ? 11 : billingMonth + 1;
    const rent = 18_000;

    const annual = await createEdgeTenant(request, auth.token, {
      rentAmount: rent,
      rentRecurrence: "annual",
      billingMonth,
      apartmentPrefix: "A",
    });

    const nextMonth =
      new Date().getMonth() === 11
        ? { year: new Date().getFullYear() + 1, month: 1 }
        : {
            year: new Date().getFullYear(),
            month: new Date().getMonth() + 2,
          };
    const rentStarts = `${nextMonth.year}-${String(nextMonth.month).padStart(2, "0")}-01`;
    const deferred = await createEdgeTenant(request, auth.token, {
      rentAmount: 9_500,
      rentStartsOn: rentStarts,
      apartmentPrefix: "S",
    });

    const onBilling = await gananciasMonth(
      request,
      auth.token,
      year,
      billingMonth,
    );
    const offBilling = await gananciasMonth(
      request,
      auth.token,
      year,
      offMonth,
    );
    const currentMonth = new Date().getMonth() + 1;
    const currentYear = new Date().getFullYear();
    const deferredNow = await gananciasMonth(
      request,
      auth.token,
      currentYear,
      currentMonth,
    );

    const annualOn = findAptRow(onBilling, annual.section, annual.apartment);
    const annualOff = findAptRow(offBilling, annual.section, annual.apartment);
    expect(annualOn?.faltante).toBe(rent);
    expect(annualOff?.faltante ?? 0).toBe(0);

    const deferredRow = findAptRow(
      deferredNow,
      deferred.section,
      deferred.apartment,
    );
    expect(deferredRow?.faltante ?? 0).toBe(0);

    const rejectParcial = await request.post(
      "http://127.0.0.1:8787/api/receipts",
      {
        headers: { Authorization: `Bearer ${auth.token}` },
        data: {
          tenantId: annual.id,
          type: "alquiler",
          issueDate: `${year}-${String(billingMonth).padStart(2, "0")}-15`,
          periodYear: year,
          periodMonth: billingMonth,
          amount: rent,
          status: "parcial",
        },
      },
    );
    expect(rejectParcial.status()).toBe(400);

    const pending = await createEdgeReceipt(request, auth.token, {
      tenantId: annual.id,
      amount: rent,
      periodYear: year,
      periodMonth: billingMonth,
      status: "pendiente",
    });
    const rejectPatchParcial = await request.patch(
      `http://127.0.0.1:8787/api/receipts/${pending.id}`,
      {
        headers: { Authorization: `Bearer ${auth.token}` },
        data: {
          type: "alquiler",
          issueDate: `${year}-${String(billingMonth).padStart(2, "0")}-15`,
          periodYear: year,
          periodMonth: billingMonth,
          amount: rent,
          status: "parcial",
          adminPassword: auth.password,
        },
      },
    );
    expect(rejectPatchParcial.status()).toBe(400);

    await voidEdgeReceipt(
      request,
      auth,
      pending.id,
      "E2E limpiar pendiente bare",
    );
    const withAbono = await createEdgeReceipt(request, auth.token, {
      tenantId: annual.id,
      amount: rent,
      periodYear: year,
      periodMonth: billingMonth,
      status: "parcial",
      details: { cobro: { partialAmount: 5_000 } },
    });
    expect(withAbono.status).toBe("parcial");

    const afterAbono = await gananciasMonth(
      request,
      auth.token,
      year,
      billingMonth,
    );
    const abonoRow = findAptRow(afterAbono, annual.section, annual.apartment);
    expect(toCents(abonoRow!.income)).toBe(toCents(5_000));
    expect(toCents(abonoRow!.faltante)).toBe(toCents(rent - 5_000));
  });

  test("cont_cruce · depósito / anulado / mora no alteran income de alquiler", async ({
    request,
  }) => {
    await allure.story("Cruce depósito anulado mora");
    await allure.severity("blocker");

    const auth = await loginContadorApi(request, "cont_cruce", "cont_cruce123");
    const { year, month } = edgePeriod();
    const rent = 12_000;
    const tenant = await createEdgeTenant(request, auth.token, {
      rentAmount: rent,
      apartmentPrefix: "D",
    });

    const before = await gananciasMonth(request, auth.token, year, month);

    await createEdgeReceipt(request, auth.token, {
      tenantId: tenant.id,
      type: "deposito",
      amount: 24_000,
      periodYear: year,
      periodMonth: month,
      status: "pagado",
    });
    await createEdgeMora(request, auth.token, {
      tenantId: tenant.id,
      rent,
      periodYear: year,
      periodMonth: month,
      percent: 8,
    });

    const afterNoise = await gananciasMonth(request, auth.token, year, month);
    expect(toCents(afterNoise.structure.income)).toBe(
      toCents(before.structure.income),
    );

    const paid = await createEdgeReceipt(request, auth.token, {
      tenantId: tenant.id,
      type: "alquiler",
      amount: rent,
      periodYear: year,
      periodMonth: month,
      status: "pagado",
    });
    const afterPaid = await gananciasMonth(request, auth.token, year, month);
    expect(toCents(afterPaid.structure.income)).toBe(
      toCents(before.structure.income + rent),
    );

    await voidEdgeReceipt(request, auth, paid.id);
    const afterVoid = await gananciasMonth(request, auth.token, year, month);
    expect(toCents(afterVoid.structure.income)).toBe(
      toCents(before.structure.income),
    );

    const row = findAptRow(afterVoid, tenant.section, tenant.apartment);
    expect(row?.faltante).toBe(rent);
  });

  test("cont_egresos · mant apto vs área + doble faltante distinto", async ({
    page,
    request,
  }) => {
    await allure.story("Egresos y doble faltante");
    await allure.severity("blocker");

    const auth = await loginContadorApi(
      request,
      "cont_egresos",
      "cont_egresos123",
    );
    const { year, month } = edgePeriod();
    const rent = 7_500;
    const maintApt = 1_200.5;
    /** Large enough to force structure deficit regardless of other income. */
    const maintArea = 500_000;
    const legal = 900.25;
    const stamp = edgeStamp();

    const tenant = await createEdgeTenant(request, auth.token, {
      rentAmount: rent,
      apartmentPrefix: "E",
    });

    const before = await gananciasMonth(request, auth.token, year, month);

    await createEdgeMaintenance(request, auth.token, {
      title: `E2E mant apt ${stamp}`,
      cost: maintApt,
      scope: "apartment",
      section: tenant.section,
      apartment: tenant.apartment,
      periodYear: year,
      periodMonth: month,
    });
    await createEdgeMaintenance(request, auth.token, {
      title: `E2E mant area ${stamp}`,
      cost: maintArea,
      scope: "area",
      areaName: `Lobby Cont ${stamp}`,
      periodYear: year,
      periodMonth: month,
    });
    await createEdgeLegal(request, auth.token, {
      tenantId: tenant.id,
      amount: legal,
      periodYear: year,
      periodMonth: month,
      detail: `E2E legal ${stamp}`,
    });

    const after = await gananciasMonth(request, auth.token, year, month);
    expect(
      toCents(after.structure.maintApts) - toCents(before.structure.maintApts),
    ).toBe(toCents(maintApt));
    expect(
      toCents(after.structure.maintAreas) -
        toCents(before.structure.maintAreas),
    ).toBe(toCents(maintArea));
    expect(
      toCents(after.structure.legal) - toCents(before.structure.legal),
    ).toBe(toCents(legal));

    const apt = findAptRow(after, tenant.section, tenant.apartment);
    expect(apt).toBeTruthy();
    expect(toCents(apt!.maint)).toBe(toCents(maintApt));
    expect(toCents(apt!.faltante)).toBe(toCents(rent));

    const rentPending = after.apartments
      .filter((r) => r.isActive !== false)
      .reduce((s, r) => s + r.faltante, 0);
    expect(after.structure.faltante).toBeGreaterThan(0);
    expect(rentPending).toBeGreaterThan(0);
    expect(toCents(after.structure.faltante)).not.toBe(toCents(rentPending));

    await loginAs(page, "cont_egresos", "cont_egresos123");
    await goTo(page, "/ganancias");
    await selectGananciasPeriod(page, year, month);
    await expect(page.getByTestId("ganancias-faltante")).toHaveAttribute(
      "data-value",
      rentPending.toFixed(2),
    );
    await expect(page.getByTestId("ganancias-expense-gap")).toHaveAttribute(
      "data-value",
      after.structure.faltante.toFixed(2),
    );
    await expect(page.getByTestId("ganancias-maint-apts")).toHaveAttribute(
      "data-value",
      after.structure.maintApts.toFixed(2),
    );
    await expect(page.getByTestId("ganancias-maint-areas")).toHaveAttribute(
      "data-value",
      after.structure.maintAreas.toFixed(2),
    );
  });

  test("cont_balanza · F5 deep link ACL 401/403 + Pagos CSV", async ({
    page,
    request,
  }) => {
    await allure.story("Transversal F5 ACL CSV");
    await allure.severity("critical");

    const noAuth = await request.get(
      "http://127.0.0.1:8787/api/ganancias?year=2026&month=1",
    );
    expect(noAuth.status()).toBe(401);

    const opLogin = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: OPERATOR_USER, password: OPERATOR_PASS },
    });
    expect(opLogin.ok()).toBeTruthy();
    const { token: opToken } = (await opLogin.json()) as { token: string };
    const forbidden = await request.get(
      "http://127.0.0.1:8787/api/ganancias?year=2026&month=1",
      { headers: { Authorization: `Bearer ${opToken}` } },
    );
    expect(forbidden.status()).toBe(403);

    await loginAs(page, OPERATOR_USER, OPERATOR_PASS);
    await page.goto("/ganancias");
    await expect(page).not.toHaveURL(/\/ganancias(\?|$)/);

    await loginAs(page, "cont_balanza", "cont_balanza123");
    await page.goto("/ganancias");
    await expect(
      page.getByRole("heading", { name: /Contabilidad|Accounting/i }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByRole("heading", { name: /Contabilidad|Accounting/i }),
    ).toBeVisible();
    await expect(page.getByTestId("ganancias-faltante")).toBeVisible();

    await goTo(page, "/pagos");
    const exportCsv = page.getByRole("button", {
      name: /Exportar CSV|Export CSV/i,
    });
    await expect(exportCsv).toBeVisible();
    const downloadPromise = page.waitForEvent("download", { timeout: 15_000 });
    await exportCsv.click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/habitare-pagos-.*\.csv/i);
  });

  test("cont_renta · baja saca cobrado del hero", async ({ request }) => {
    await allure.story("Baja inactive income");
    await allure.severity("critical");

    const auth = await loginContadorApi(request, "cont_renta", "cont_renta123");
    const { year, month } = edgePeriod();
    const rent = 11_000;
    const tenant = await createEdgeTenant(request, auth.token, {
      rentAmount: rent,
      apartmentPrefix: "B",
    });
    const before = await gananciasMonth(request, auth.token, year, month);
    await createEdgeReceipt(request, auth.token, {
      tenantId: tenant.id,
      amount: rent,
      periodYear: year,
      periodMonth: month,
      status: "pagado",
    });
    const afterPaid = await gananciasMonth(request, auth.token, year, month);
    expect(toCents(afterPaid.structure.income)).toBe(
      toCents(before.structure.income + rent),
    );

    await deactivateEdgeTenant(request, auth, tenant.id);
    const afterBaja = await gananciasMonth(request, auth.token, year, month);
    expect(toCents(afterBaja.structure.income)).toBe(
      toCents(before.structure.income),
    );
    const row = findAptRow(afterBaja, tenant.section, tenant.apartment);
    expect(row?.isActive).toBe(false);
    expect(toCents(row!.income)).toBe(toCents(rent));
  });
});
