import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAs } from "./helpers/auth";

const API = "http://127.0.0.1:8787";
const YEAR = 2026;
const MONTH = 11;

type AptRow = {
  key: string;
  income: number;
  faltante: number;
  isActive?: boolean;
};

type TenantRow = {
  section: string;
  apartment: string;
  isActive: boolean;
};

/**
 * Opens the dashboard/contabilidad period picker and selects year/month.
 */
async function pickPeriod(
  page: import("@playwright/test").Page,
  year: number,
  month: number,
  testIdPrefix: "dashboard" | "ganancias",
): Promise<void> {
  const root =
    testIdPrefix === "dashboard"
      ? page.locator("body")
      : page.getByTestId("ganancias-period-meta");
  await root.getByTestId("dashboard-period-label").click();
  const yearBtn = page.getByRole("button", { name: String(year), exact: true });
  if (await yearBtn.isVisible().catch(() => false)) {
    await yearBtn.click();
  }
  const monthNames = [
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
  await page
    .getByRole("button", { name: monthNames[month - 1], exact: true })
    .click();
}

test.describe("Paridad Falta por cobrar · Tablero vs Contabilidad", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Pending collect parity");
  });

  for (const run of [1, 2, 3] as const) {
    test(`validación #${run}: pendiente Tablero === Contabilidad (Nov 2026)`, async ({
      page,
      request,
    }) => {
      await allure.story(`Parity run ${run}`);
      await allure.severity("critical");

      const login = await request.post(`${API}/api/auth/login`, {
        data: { username: "mariel", password: "mariel123" },
      });
      expect(login.ok(), `login run ${run}`).toBeTruthy();
      const { token } = (await login.json()) as { token: string };
      const headers = { Authorization: `Bearer ${token}` };

      const [gananciasRes, tenantsRes] = await Promise.all([
        request.get(`${API}/api/ganancias?year=${YEAR}&month=${MONTH}`, {
          headers,
        }),
        request.get(`${API}/api/tenants`, { headers }),
      ]);
      expect(gananciasRes.ok()).toBeTruthy();
      expect(tenantsRes.ok()).toBeTruthy();

      const ganancias = (await gananciasRes.json()) as {
        apartments: AptRow[];
      };
      const tenants = (await tenantsRes.json()) as { items: TenantRow[] };

      const activeKeys = new Set(
        tenants.items
          .filter((t) => t.isActive)
          .map(
            (t) =>
              `${t.section.trim().toUpperCase()}|${t.apartment.trim().toUpperCase()}`,
          ),
      );

      const apiPending = ganancias.apartments
        .filter((a) => a.isActive !== false && activeKeys.has(a.key))
        .reduce((s, a) => s + Math.max(0, Number(a.faltante) || 0), 0);

      await allure.parameter("apiPending", apiPending.toFixed(2));

      await loginAs(page, "mariel", "mariel123");
      await goTo(page, "/dashboard");
      await pickPeriod(page, YEAR, MONTH, "dashboard");

      const dash = page.getByTestId("dashboard-pending-collect");
      await expect(dash).toBeVisible();
      await expect(dash).not.toHaveText("…");
      await expect
        .poll(async () => Number(await dash.getAttribute("data-value")), {
          timeout: 15_000,
        })
        .toBeCloseTo(apiPending, 2);
      const dashValue = Number(await dash.getAttribute("data-value"));

      await goTo(page, "/ganancias");
      // Contabilidad period: ensure month mode Nov 2026
      const mesBtn = page.getByRole("button", { name: /^Mes$/i });
      if (await mesBtn.isVisible().catch(() => false)) {
        await mesBtn.click();
      }
      await pickPeriod(page, YEAR, MONTH, "ganancias");

      const contab = page.getByTestId("ganancias-faltante");
      await expect(contab).toBeVisible();
      await expect
        .poll(async () => Number(await contab.getAttribute("data-value")), {
          timeout: 15_000,
        })
        .toBeCloseTo(apiPending, 2);
      const contabValue = Number(await contab.getAttribute("data-value"));

      expect(dashValue).toBeCloseTo(contabValue, 2);
      expect(dashValue).toBeCloseTo(apiPending, 2);
      expect(contabValue).toBeCloseTo(apiPending, 2);

      await allure.parameter("dashboardPending", dashValue.toFixed(2));
      await allure.parameter("contabilidadPending", contabValue.toFixed(2));
      await allure.parameter(
        "delta",
        Math.abs(dashValue - contabValue).toFixed(4),
      );
    });
  }
});
