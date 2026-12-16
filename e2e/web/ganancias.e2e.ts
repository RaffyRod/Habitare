import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import {
  clearGananciasAptFilter,
  expectChartMatchesMonthly,
  expectStructureOnPage,
  fetchGanancias,
  filterGananciasAptsByText,
  formatRd,
  reloadGananciasPeriod,
  seedExactLedger,
  selectGananciasPeriod,
  toCents,
} from "./helpers/ganancias";
import { deactivateE2eTenants } from "./helpers/tenants";

test.describe("Ganancias", () => {
  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: muestra trio ganancia + egresos + faltante y tabla", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Trio y tabla");
    await allure.severity("critical");

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");
    await expect(
      page.getByRole("heading", { name: "Contabilidad" }),
    ).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Ganancia neta" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Total egresos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Alquiler pendiente" }),
    ).toBeVisible();
    await expect(page.getByTestId("ganancias-faltante")).toBeVisible();
    await expect(page.getByText("Mant. aptos").first()).toBeVisible();
    await expect(page.getByText("Mant. áreas").first()).toBeVisible();
    await expect(page.getByText("Legales").first()).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Apartamentos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Apto" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Ganancia" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Alquiler pendiente" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /Tendencia/i }),
    ).toBeVisible();
  });

  test("positivo: cambia a año entero y muestra chip de 12 meses", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Alcance año");
    await allure.severity("critical");

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");

    await page.getByRole("tab", { name: "Año entero" }).click();
    await expect(page.getByRole("tab", { name: "Año entero" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(page.getByTestId("ganancias-period-meta")).toHaveCount(0);
    await expect(page.getByLabel("Año")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Ganancia neta" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Alquiler pendiente" }),
    ).toBeVisible();
    await expect(page.getByTestId("ganancias-faltante")).toBeVisible();
  });

  test("positivo: calendario de periodo vuelve en alcance Mes", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Alcance mes");
    await allure.severity("normal");

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");

    await page.getByRole("tab", { name: "Año entero" }).click();
    await page.getByRole("tab", { name: "Mes", exact: true }).click();
    await expect(page.getByTestId("ganancias-period-meta")).toBeVisible();
    await expect(page.getByTestId("dashboard-period-label")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Ganancia neta" }),
    ).toBeVisible();
  });

  test("positivo: valores exactos de ingresos, egresos y gráfico tras movimientos", async ({
    page,
    request,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Valores exactos ingresos egresos gráfico");
    await allure.severity("blocker");

    const seeded = await seedExactLedger(request, {
      year: new Date().getFullYear(),
      month: 2,
    });
    const { before, after, income, legal, maintApt, maintArea } = seeded;

    expect(toCents(after.structure.income - before.structure.income)).toBe(
      toCents(income),
    );
    expect(toCents(after.structure.legal - before.structure.legal)).toBe(
      toCents(legal),
    );
    expect(
      toCents(after.structure.maintApts - before.structure.maintApts),
    ).toBe(toCents(maintApt));
    expect(
      toCents(after.structure.maintAreas - before.structure.maintAreas),
    ).toBe(toCents(maintArea));
    expect(toCents(after.structure.egresos - before.structure.egresos)).toBe(
      toCents(legal + maintApt + maintArea),
    );
    expect(toCents(after.structure.egresos)).toBe(
      toCents(
        after.structure.maintApts +
          after.structure.maintAreas +
          after.structure.legal +
          (after.structure.salaries ?? 0),
      ),
    );
    expect(
      toCents(after.structure.gain) - toCents(after.structure.faltante),
    ).toBe(toCents(after.structure.income) - toCents(after.structure.egresos));

    const monthPoint = after.monthly.find((p) => p.month === seeded.month);
    expect(monthPoint).toBeTruthy();
    expect(toCents(monthPoint!.income)).toBe(toCents(after.structure.income));
    expect(toCents(monthPoint!.egresos)).toBe(toCents(after.structure.egresos));
    expect(toCents(monthPoint!.gain)).toBe(toCents(after.structure.gain));
    expect(toCents(monthPoint!.faltante)).toBe(
      toCents(after.structure.faltante),
    );

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");
    await selectGananciasPeriod(page, seeded.year, seeded.month);
    await expectStructureOnPage(page, after.structure, after.apartments);
    await expectChartMatchesMonthly(page, after.monthly);

    const aptKey = `${seeded.section}${seeded.apartment}`;
    const aptRow = after.apartments.find(
      (r) => r.section === seeded.section && r.apartment === seeded.apartment,
    );
    expect(aptRow).toBeTruthy();
    await filterGananciasAptsByText(page, seeded.tenantName);
    await expect(page.getByTestId(`ganancias-apt-${aptKey}`)).toBeVisible();
    await expect(
      page.getByTestId(`ganancias-apt-income-${aptKey}`),
    ).toHaveAttribute("data-value", income.toFixed(2));
    await expect(page.getByTestId(`ganancias-apt-income-${aptKey}`)).toHaveText(
      formatRd(income),
    );
    await expect(
      page.getByTestId(`ganancias-apt-legal-${aptKey}`),
    ).toHaveAttribute("data-value", legal.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-apt-maint-${aptKey}`),
    ).toHaveAttribute("data-value", maintApt.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-apt-gain-${aptKey}`),
    ).toHaveAttribute("data-value", aptRow!.gain.toFixed(2));
    await expect(
      page.getByTestId(`ganancias-apt-faltante-${aptKey}`),
    ).toHaveAttribute("data-value", aptRow!.faltante.toFixed(2));
  });

  test("positivo: gráfico e ingresos se actualizan al entrar más dinero", async ({
    page,
    request,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Refresh contable al cobrar");
    await allure.severity("critical");

    const seeded = await seedExactLedger(request, {
      year: new Date().getFullYear(),
      month: 3,
    });

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");
    await selectGananciasPeriod(page, seeded.year, seeded.month);
    await expectStructureOnPage(
      page,
      seeded.after.structure,
      seeded.after.apartments,
    );

    const extraIncome = 3_500.75;
    const isoDay = `${seeded.year}-${String(seeded.month).padStart(2, "0")}-20`;
    const stamp = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 5)}`;
    const extraTenant = await request.post(
      "http://127.0.0.1:8787/api/tenants",
      {
        headers: { Authorization: `Bearer ${seeded.token}` },
        data: {
          section: "G",
          apartment: `X${stamp.slice(-6).toUpperCase()}`,
          fullName: `E2E Extra ${stamp}`,
          phone: null,
          rentAmount: extraIncome,
          paymentDay: 5,
          contractExpiresOn: null,
          rentStartsOn: `${seeded.year}-${String(seeded.month).padStart(2, "0")}-01`,
        },
      },
    );
    expect(extraTenant.ok()).toBeTruthy();
    const tenant = (await extraTenant.json()) as { id: string };

    const receipt = await request.post("http://127.0.0.1:8787/api/receipts", {
      headers: { Authorization: `Bearer ${seeded.token}` },
      data: {
        tenantId: tenant.id,
        type: "alquiler",
        issueDate: isoDay,
        periodYear: seeded.year,
        periodMonth: seeded.month,
        amount: extraIncome,
        status: "pagado",
      },
    });
    expect(receipt.ok()).toBeTruthy();

    const refreshed = await fetchGanancias(
      request,
      seeded.token,
      seeded.year,
      seeded.month,
    );
    expect(
      toCents(refreshed.structure.income - seeded.after.structure.income),
    ).toBe(toCents(extraIncome));

    await reloadGananciasPeriod(
      page,
      seeded.year,
      seeded.month,
      refreshed.structure.income,
    );
    await expectStructureOnPage(
      page,
      refreshed.structure,
      refreshed.apartments,
    );
    await expectChartMatchesMonthly(page, refreshed.monthly);
    await expect(
      page.getByTestId(`ganancias-bar-income-${seeded.month}`),
    ).toHaveAttribute("data-value", refreshed.structure.income.toFixed(2));
  });

  test("positivo: tabla filtra por apto/nombre, ordena y pagina de 10", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Tabla filter sort pagination");
    await allure.severity("critical");

    await loginAsAdmin(page);
    await goTo(page, "/ganancias");
    await expect(page.getByTestId("ganancias-apts-panel")).toBeVisible();
    await expect(page.getByTestId("ganancias-apt-filter")).toBeVisible();
    await expect(page.getByTestId("ganancias-apt-pagination")).toBeVisible();

    const results = page.getByTestId("ganancias-apt-results");
    await expect(results).toBeVisible();
    const resultsText = await results.innerText();
    const totalMatch = resultsText.match(/de\s+(\d+)/i);
    const total = totalMatch ? Number(totalMatch[1]) : 0;

    if (total > 10) {
      await expect(page.getByTestId("ganancias-apt-page")).toHaveText(
        new RegExp(`1\\s*/\\s*${Math.ceil(total / 10)}`),
      );
      const rowsPage1 = page.locator(
        '[data-testid="ganancias-apts-panel"] tbody tr',
      );
      await expect(rowsPage1).toHaveCount(10);
      await page.getByTestId("ganancias-apt-next").click();
      await expect(page.getByTestId("ganancias-apt-page")).toContainText("2 /");
      await page.getByTestId("ganancias-apt-prev").click();
      await expect(page.getByTestId("ganancias-apt-page")).toContainText("1 /");
    }

    await page.getByTestId("ganancias-sort-income").click();
    await expect(page.getByTestId("ganancias-sort-income")).toHaveAttribute(
      "aria-pressed",
      "true",
    );

    const firstName = await page
      .locator('[data-testid="ganancias-apts-panel"] tbody tr')
      .first()
      .locator("strong")
      .innerText();
    if (firstName.trim()) {
      await filterGananciasAptsByText(page, firstName.trim());
      await expect(page.getByTestId("ganancias-apt-results")).not.toHaveText(
        "0 resultados",
      );
      await expect(
        page.locator('[data-testid="ganancias-apts-panel"] tbody tr').first(),
      ).toContainText(firstName.trim());
    }

    await clearGananciasAptFilter(page);
    await expect(page.getByTestId("ganancias-apt-results")).toHaveText(
      "0 resultados",
    );
  });

  test("negativo: /ganancias sin sesión vuelve a login", async ({
    browser,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/ganancias");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
