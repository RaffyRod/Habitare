import { expect, test, type Page } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  ADMIN_PASS,
  ADMIN_USER,
  goTo,
  loginAs,
  loginAsAdmin,
  OPERATOR_PASS,
  OPERATOR_USER,
} from "./helpers/auth";
import {
  createEdgeReceipt,
  createEdgeTenant,
  gananciasMonth,
  loginContadorApi,
} from "./helpers/contadores";
import { deactivateE2eTenants } from "./helpers/tenants";

/** Stable past month in the current year for seeded ledger edges. */
function edgePeriod(now = new Date()): { year: number; month: number } {
  const year = now.getFullYear();
  const current = now.getMonth() + 1;
  const month = current === 1 ? 1 : Math.min(4, current - 1);
  return { year, month };
}

/** Billing-mode collection month (next_month → previous calendar month). */
function collectionPeriod(now = new Date()): { year: number; month: number } {
  return {
    year: now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(),
    month: now.getMonth() === 0 ? 12 : now.getMonth(),
  };
}

const MONTH_LABEL_ES = [
  "Enero",
  "Febrero",
  "Marzo",
  "Abril",
  "Mayo",
  "Junio",
  "Julio",
  "Agosto",
  "Septiembre",
  "Octubre",
  "Noviembre",
  "Diciembre",
] as const;

type DashMoney = { collected: number; pending: number; owing: number };

/**
 * Reads Tablero Cobrado / Falta / owing after metrics leave the loading state.
 */
async function readDashboardMoney(page: Page): Promise<DashMoney> {
  await goTo(page, "/dashboard");
  const collected = page.getByTestId("dashboard-collected-month");
  const pending = page.getByTestId("dashboard-pending-collect");
  const owing = page.getByTestId("dashboard-owing-count");
  await expect
    .poll(async () => {
      const value = await collected.getAttribute("data-value");
      const text = await collected.textContent();
      return Boolean(value && text && !text.includes("…"));
    })
    .toBeTruthy();
  return {
    collected: Number(await collected.getAttribute("data-value")),
    pending: Number(await pending.getAttribute("data-value")),
    owing: Number(await owing.getAttribute("data-owing")),
  };
}

/**
 * Pays full alquiler for a tenant via Recibo → verificación Completo (UI).
 */
async function payAlquilerViaReciboUi(
  page: Page,
  opts: {
    tenantId: string;
    amount: number;
    year: number;
    month: number;
  },
): Promise<void> {
  await goTo(page, "/recibo");
  const tenantSelect = page.getByLabel(/Buscar inquilino|Search tenant/i);
  await expect(tenantSelect).toBeEnabled({ timeout: 20_000 });
  await expect(
    tenantSelect.locator(`option[value="${opts.tenantId}"]`),
  ).toHaveCount(1);
  await tenantSelect.selectOption(opts.tenantId);
  await page
    .getByLabel(/^Mes$|^Month$/i)
    .selectOption({ label: MONTH_LABEL_ES[opts.month - 1] });
  await page
    .getByLabel(/Pago de alquiler|Rent payment/i)
    .fill(String(opts.amount));
  await page.evaluate(() => {
    window.print = () => undefined;
  });
  await page.getByRole("button", { name: /^Imprimir$|^Print$/i }).click();
  const dialog = page.getByRole("dialog", {
    name: /Verificación del cobro|Payment verification/i,
  });
  await dialog.getByRole("button", { name: /^Completo$|^Complete$/i }).click();
  await dialog
    .getByRole("checkbox", {
      name: /Confirmo que ya recibí|I confirm that I (already )?received/i,
    })
    .check();
  await dialog
    .getByRole("button", { name: /Guardar e imprimir|Save and print/i })
    .click();
  await expect(page.getByText(/Recibo guardado|Receipt saved/i)).toBeVisible({
    timeout: 20_000,
  });
}

/**
 * On-commit GATE suite — see docs/e2e/CRITICAL-SCENARIOS.md
 * Filter: pnpm test:e2e:critical  →  --grep @critical
 */
test.describe("Critical regression · GATE @critical", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Critical regression");
    await allure.severity("blocker");
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test(
    "CR-AUTH-01 · login admin → Dashboard",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-AUTH-01");
      await loginAsAdmin(page);
      await expect(
        page.getByRole("heading", { name: /Tablero|Dashboard/i }),
      ).toBeVisible();
    },
  );

  test(
    "CR-AUTH-02 · rechaza contraseña incorrecta",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-AUTH-02");
      await page.goto("/login");
      await page
        .getByRole("textbox", { name: /Usuario|Username/i })
        .fill(ADMIN_USER);
      await page.locator("#pass").fill("clave-incorrecta");
      await page
        .getByRole("button", { name: /Iniciar sesión|Sign in/i })
        .click();
      await expect(page.getByRole("alert")).toBeVisible();
      await expect(
        page.getByRole("heading", { name: "Habitare" }),
      ).toBeVisible();
    },
  );

  test(
    "CR-AUTH-03 · /recibo sin sesión → login",
    { tag: "@critical" },
    async ({ browser }) => {
      await allure.story("CR-AUTH-03");
      const context = await browser.newContext();
      const page = await context.newPage();
      await page.goto("http://localhost:5173/recibo");
      await expect(
        page.getByRole("button", { name: /Iniciar sesión|Sign in/i }),
      ).toBeVisible();
      await context.close();
    },
  );

  test(
    "CR-ACL-01 · operator GET ganancias → 403",
    { tag: "@critical" },
    async ({ request }) => {
      await allure.story("CR-ACL-01");
      const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
        data: { username: OPERATOR_USER, password: OPERATOR_PASS },
      });
      expect(login.ok()).toBeTruthy();
      const { token } = (await login.json()) as { token: string };
      const year = new Date().getFullYear();
      const res = await request.get(
        `http://127.0.0.1:8787/api/ganancias?year=${year}&month=1`,
        { headers: { Authorization: `Bearer ${token}` } },
      );
      expect(res.status()).toBe(403);
    },
  );

  test(
    "CR-ACL-02 · operator no permanece en /ganancias",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-ACL-02");
      await loginAs(page, OPERATOR_USER, OPERATOR_PASS);
      await page.goto("/ganancias");
      await expect(page).not.toHaveURL(/\/ganancias(\?|$)/);
    },
  );

  test(
    "CR-ACL-03 · laura no abre Generar recibo",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-ACL-03");
      await loginAs(page, "laura", "laura123");
      const reciboNav = page
        .getByRole("navigation", { name: /Secciones|Sections/i })
        .locator('a[href="/recibo"]');
      await expect(reciboNav).toHaveCount(0);
      await page.goto("/recibo");
      await expect(page).not.toHaveURL(/\/recibo(\?|$)/);
    },
  );

  test(
    "CR-RCP-01 · Generar recibo muestra campos clave",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-RCP-01");
      await loginAsAdmin(page);
      await goTo(page, "/recibo");
      await expect(
        page.getByLabel(/Fecha inicio período|Period start/i),
      ).toBeVisible();
      await expect(
        page.getByLabel(/Fecha final período|Period end/i),
      ).toBeVisible();
      await expect(
        page.getByRole("button", { name: /Imprimir|Print/i }),
      ).toBeVisible();
    },
  );

  test(
    "CR-RCP-02 · seleccionar inquilino rellena alquiler",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-RCP-02");
      await loginAsAdmin(page);
      await goTo(page, "/recibo");
      const tenantSelect = page.getByLabel(/Buscar inquilino|Search tenant/i);
      await expect(tenantSelect).toBeVisible();
      await tenantSelect.selectOption({ index: 1 });
      await expect(
        page.getByLabel(/Pago de alquiler|Rent payment/i),
      ).not.toHaveValue("");
    },
  );

  test(
    "CR-RCP-03 · POST recibo alquiler pagado",
    { tag: "@critical" },
    async ({ request }) => {
      await allure.story("CR-RCP-03");
      const auth = await loginContadorApi(request, ADMIN_USER, ADMIN_PASS);
      const { year, month } = edgePeriod();
      const tenant = await createEdgeTenant(request, auth.token, {
        rentAmount: 9_500,
        apartmentPrefix: "R",
      });
      const receipt = await createEdgeReceipt(request, auth.token, {
        tenantId: tenant.id,
        amount: 9_500,
        periodYear: year,
        periodMonth: month,
        status: "pagado",
      });
      expect(receipt.id).toBeTruthy();
    },
  );

  test(
    "CR-ACC-01 · ganancias mes · identidades structure",
    { tag: "@critical" },
    async ({ request }) => {
      await allure.story("CR-ACC-01");
      const auth = await loginContadorApi(
        request,
        "cont_balanza",
        "cont_balanza123",
      );
      const { year, month } = edgePeriod();
      const report = await gananciasMonth(request, auth.token, year, month);
      const s = report.structure;
      const round2 = (n: number) => Math.round(n * 100) / 100;
      const egresos = round2(s.maintApts + s.maintAreas + s.legal + s.salaries);
      expect(round2(s.egresos)).toBe(egresos);
      expect(round2(s.net)).toBe(round2(s.income - s.egresos));
      expect(round2(s.gain)).toBe(Math.max(0, round2(s.net)));
      expect(round2(s.faltante)).toBe(Math.max(0, round2(-s.net)));
    },
  );

  test(
    "CR-ACC-02 · Contabilidad UI hero visible",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-ACC-02");
      await loginAs(page, "elena", "elena123");
      await goTo(page, "/ganancias");
      await expect(
        page.getByRole("heading", { name: /Contabilidad|Accounting/i }),
      ).toBeVisible();
      await expect(page.getByTestId("ganancias-income")).toBeVisible();
      await expect(page.getByTestId("ganancias-faltante")).toBeVisible();
    },
  );

  test(
    "CR-PAY-01 · Pagos Export CSV descarga archivo",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-PAY-01");
      await loginAsAdmin(page);
      await goTo(page, "/pagos");
      const exportCsv = page.getByRole("button", {
        name: /Exportar CSV|Export CSV/i,
      });
      await expect(exportCsv).toBeVisible();
      const downloadPromise = page.waitForEvent("download", {
        timeout: 15_000,
      });
      await exportCsv.click();
      const download = await downloadPromise;
      expect(download.suggestedFilename()).toMatch(/habitare-pagos-.*\.csv/i);
    },
  );

  test(
    "CR-MORA-01 · operator no PUT mora-percent",
    { tag: "@critical" },
    async ({ request }) => {
      await allure.story("CR-MORA-01");
      const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
        data: { username: OPERATOR_USER, password: OPERATOR_PASS },
      });
      expect(login.ok()).toBeTruthy();
      const { token } = (await login.json()) as { token: string };
      const res = await request.put(
        "http://127.0.0.1:8787/api/settings/mora-percent",
        {
          headers: { Authorization: `Bearer ${token}` },
          data: { moraPercent: 9, adminPassword: OPERATOR_PASS },
        },
      );
      expect(res.status()).toBeGreaterThanOrEqual(400);
    },
  );

  test(
    "CR-MORA-02 · admin Guardar % · operator solo lectura",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-MORA-02");
      await loginAsAdmin(page);
      await goTo(page, "/notificaciones/mora");
      await expect(
        page.getByRole("button", { name: /Guardar %|Save %/i }),
      ).toBeVisible();

      await loginAs(page, OPERATOR_USER, OPERATOR_PASS);
      await goTo(page, "/notificaciones/mora");
      await expect(
        page.getByRole("button", { name: /Guardar %|Save %/i }),
      ).toHaveCount(0);
      await expect(page.getByLabel(/Porcentaje|Percentage/i)).toBeDisabled();
    },
  );

  test(
    "CR-TNT-01 · Inquilinos lista carga",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-TNT-01");
      await loginAs(page, "sofia", "sofia123");
      await goTo(page, "/inquilinos");
      await expect(
        page.getByRole("heading", { name: /Inquilinos|Tenants/i }),
      ).toBeVisible();
    },
  );

  test(
    "CR-CFG-01 · Configuración abre (admin)",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-CFG-01");
      await loginAs(page, "miguel", "miguel123");
      await goTo(page, "/configuracion");
      await expect(
        page.getByRole("heading", {
          name: /Configuración|Settings|Configuration/i,
        }),
      ).toBeVisible();
    },
  );

  test(
    "CR-REM-01 · pagado no aparece en Cobros de hoy",
    { tag: "@critical" },
    async ({ page, request }) => {
      await allure.story("CR-REM-01");
      const now = new Date();
      const paymentDay = Math.min(30, now.getDate());
      // Calendar day 31 cannot match paymentDay 1–30; skip would hide the gate.
      test.skip(now.getDate() > 30, "No paymentDay maps to calendar day 31");

      // Collection period = Dashboard default (next_month → previous calendar month).
      const collMonth = now.getMonth() === 0 ? 12 : now.getMonth();
      const collYear =
        now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear();

      const auth = await loginContadorApi(request, ADMIN_USER, ADMIN_PASS);
      const unpaid = await createEdgeTenant(request, auth.token, {
        rentAmount: 9_000,
        paymentDay,
        apartmentPrefix: "RU",
      });
      const paid = await createEdgeTenant(request, auth.token, {
        rentAmount: 9_000,
        paymentDay,
        apartmentPrefix: "RP",
      });
      await createEdgeReceipt(request, auth.token, {
        tenantId: paid.id,
        amount: paid.rentAmount,
        status: "pagado",
        periodYear: collYear,
        periodMonth: collMonth,
      });

      await loginAsAdmin(page);
      await goTo(page, "/dashboard");

      const todayPanel = page.getByTestId("dashboard-today-cobros");
      await expect(todayPanel).toBeVisible();
      await expect(
        todayPanel.getByText(unpaid.fullName, { exact: true }),
      ).toBeVisible();
      await expect(
        todayPanel.getByText(paid.fullName, { exact: true }),
      ).toHaveCount(0);
    },
  );

  test(
    "CR-PAY-06 · Falta Tablero = Contabilidad rentPending",
    { tag: "@critical" },
    async ({ page, request }) => {
      await allure.story("CR-PAY-06");
      const now = new Date();
      const period = {
        year: now.getMonth() === 0 ? now.getFullYear() - 1 : now.getFullYear(),
        month: now.getMonth() === 0 ? 12 : now.getMonth(),
      };
      const auth = await loginContadorApi(request, ADMIN_USER, ADMIN_PASS);
      const rent = 8_750;
      const unpaid = await createEdgeTenant(request, auth.token, {
        rentAmount: rent,
        paymentDay: 5,
        rentStartsOn: `${period.year}-01-01`,
        apartmentPrefix: "FP",
      });

      const before = await gananciasMonth(
        request,
        auth.token,
        period.year,
        period.month,
      );
      const apiPending = Math.max(0, Number(before.rentPending) || 0);
      const owingApts = before.apartments.filter(
        (a) => a.isActive !== false && Math.max(0, Number(a.faltante) || 0) > 0,
      ).length;

      await loginAsAdmin(page);
      await goTo(page, "/dashboard");
      const dash = page.getByTestId("dashboard-pending-collect");
      await expect(dash).toBeVisible();
      await expect
        .poll(async () => Number(await dash.getAttribute("data-value")), {
          timeout: 15_000,
        })
        .toBeCloseTo(apiPending, 2);

      const owing = page.getByTestId("dashboard-owing-count");
      await expect(owing).toBeVisible();
      await expect
        .poll(async () => Number(await owing.getAttribute("data-owing")), {
          timeout: 15_000,
        })
        .toBe(owingApts);

      await createEdgeReceipt(request, auth.token, {
        tenantId: unpaid.id,
        amount: rent,
        status: "pagado",
        periodYear: period.year,
        periodMonth: period.month,
      });
      const after = await gananciasMonth(
        request,
        auth.token,
        period.year,
        period.month,
      );
      const afterPending = Math.max(0, Number(after.rentPending) || 0);
      expect(afterPending).toBeCloseTo(Math.max(0, apiPending - rent), 2);

      await page.reload();
      const dashAfter = page.getByTestId("dashboard-pending-collect");
      await expect(dashAfter).toBeVisible();
      await expect
        .poll(async () => Number(await dashAfter.getAttribute("data-value")), {
          timeout: 15_000,
        })
        .toBeCloseTo(afterPending, 2);
      const owingAfter = page.getByTestId("dashboard-owing-count");
      await expect
        .poll(async () => Number(await owingAfter.getAttribute("data-owing")), {
          timeout: 15_000,
        })
        .toBe(
          after.apartments.filter(
            (a) =>
              a.isActive !== false && Math.max(0, Number(a.faltante) || 0) > 0,
          ).length,
        );
    },
  );

  test(
    "CR-PAY-07 · Cobrar en Recibo sube Cobrado y baja Falta (×4)",
    { tag: "@critical" },
    async ({ page, request }) => {
      await allure.story("CR-PAY-07");
      const period = collectionPeriod();
      const auth = await loginContadorApi(request, ADMIN_USER, ADMIN_PASS);
      const rents = [8_111, 8_222, 8_333, 8_444] as const;

      await loginAsAdmin(page);

      for (let i = 0; i < rents.length; i += 1) {
        const rent = rents[i];
        const tenant = await createEdgeTenant(request, auth.token, {
          rentAmount: rent,
          paymentDay: 5,
          rentStartsOn: `${period.year}-01-01`,
          apartmentPrefix: `P7${i}`,
        });

        const before = await readDashboardMoney(page);
        await payAlquilerViaReciboUi(page, {
          tenantId: tenant.id,
          amount: rent,
          year: period.year,
          month: period.month,
        });
        const after = await readDashboardMoney(page);

        expect(after.collected - before.collected).toBeCloseTo(rent, 2);
        expect(before.pending - after.pending).toBeCloseTo(rent, 2);
        expect(after.owing).toBe(before.owing - 1);
      }
    },
  );

  test(
    "CR-HIS-01 · Historial abre en período de cobro (mes vencido)",
    { tag: "@critical" },
    async ({ page }) => {
      await allure.story("CR-HIS-01");
      const now = new Date();
      // next_month default → previous calendar month
      const expected = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const monthNames = [
        "Enero",
        "Febrero",
        "Marzo",
        "Abril",
        "Mayo",
        "Junio",
        "Julio",
        "Agosto",
        "Septiembre",
        "Octubre",
        "Noviembre",
        "Diciembre",
      ];
      const expectedLabel = `${monthNames[expected.getMonth()]} ${expected.getFullYear()}`;

      await loginAsAdmin(page);
      await goTo(page, "/historial");
      await expect(
        page.getByRole("heading", { name: /Historial|History/i }),
      ).toBeVisible();
      await expect(page.getByTestId("dashboard-period-label")).toHaveText(
        expectedLabel,
      );
    },
  );

  test(
    "CR-NTF-01 · Fecha contrato = inicio alquiler · ruta sin nombre duplicado",
    { tag: "@critical" },
    async ({ page, request }) => {
      await allure.story("CR-NTF-01");
      const rentStartsOn = "2026-01-11";
      const auth = await loginContadorApi(request, ADMIN_USER, ADMIN_PASS);
      const tenant = await createEdgeTenant(request, auth.token, {
        rentAmount: 10_000,
        paymentDay: 5,
        rentStartsOn,
        apartmentPrefix: "NC",
      });

      await loginAsAdmin(page);
      await goTo(page, "/notificaciones");
      await page.getByRole("tab", { name: /Aumento|Increase/i }).click();
      await page.locator("#n-tenant").selectOption({ value: tenant.id });

      await expect(page.locator("#n-contract")).toHaveValue(rentStartsOn);
      await expect(
        page.getByText(/inicio de contrato|contract start/i).first(),
      ).toBeVisible();
      await expect(
        page.getByText(/11 de enero de 2026|January 11, 2026/i).first(),
      ).toBeVisible();

      const savePath = page
        .locator("code")
        .filter({ hasText: /Notificaciones\\/ });
      await expect(savePath.first()).toBeVisible();
      const pathText = (await savePath.first().textContent()) ?? "";
      expect(pathText).toContain(`Notificaciones\\${tenant.fullName}\\`);
      expect(pathText).toMatch(/\\aumento - /);
      // Folder already has the tenant — file name must not repeat it.
      expect(pathText).not.toContain(`${tenant.fullName}\\${tenant.fullName}`);
    },
  );
});
