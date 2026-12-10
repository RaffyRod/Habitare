import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  goTo,
  loginAs,
  QA_DARK_PASS,
  QA_DARK_USER,
  QA_LIGHT_PASS,
  QA_LIGHT_USER,
} from "./helpers/auth";
import { expectReadableContrast, setAppTheme } from "./helpers/theme";

/**
 * Seeds a temporary employee via UI so salary contrast can be checked.
 */
async function ensureEmployeeForVisibility(
  page: import("@playwright/test").Page,
) {
  await goTo(page, "/personal");
  const existing = page.locator("[data-testid^=personal-salary-]");
  if ((await existing.count()) > 0) return;

  const name = `QA Vis ${Date.now()}`;
  await page
    .getByRole("button", { name: /Registrar empleado|Add employee/i })
    .click();
  await page.locator("#emp-name").fill(name);
  await page.locator("#emp-role").fill("QA");
  await page.locator("#emp-salary").fill("18000");
  await page.getByRole("button", { name: /Guardar|Save/i }).click();
  await expect(page.getByText(name)).toBeVisible();
}

test.describe("Visibilidad light mode (qa_light)", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Theme visibility");
    await loginAs(page, QA_LIGHT_USER, QA_LIGHT_PASS);
    await setAppTheme(page, "light");
  });

  test("positivo: contraste de nav, tablero y Manejo de empleados en light", async ({
    page,
  }) => {
    await allure.story("qa_light review");
    await allure.severity("critical");

    await goTo(page, "/dashboard");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: "Tablero" }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByTestId("dashboard-stat-tenants"),
      4.5,
    );

    await ensureEmployeeForVisibility(page);
    await expectReadableContrast(
      page,
      page.getByRole("heading", {
        name: /Manejo de empleados|Employee management/i,
      }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.locator("[data-testid^=personal-salary-]").first(),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.locator("[data-testid^=personal-monthly-]").first(),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByRole("button", { name: /Acciones|Actions/i }).first(),
      3.5,
    );
  });

  test("positivo: Usuarios y Contabilidad legibles en light", async ({
    page,
  }) => {
    await allure.story("qa_light users + earnings");
    await allure.severity("normal");

    await goTo(page, "/usuarios");
    await expect(
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
    ).toBeVisible();
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
      4.5,
    );

    await goTo(page, "/ganancias");
    await expect(
      page.getByRole("heading", { name: /Contabilidad|Accounting|Ganancias/i }),
    ).toBeVisible();
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Contabilidad|Accounting|Ganancias/i }),
      4.5,
    );
    const faltante = page
      .locator('[data-testid^="ganancias-apt-faltante-"]')
      .first();
    await expect(faltante).toBeVisible();
    await expectReadableContrast(page, faltante, 4.5);
  });
});

test.describe("Visibilidad dark mode (qa_dark)", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Theme visibility");
    await loginAs(page, QA_DARK_USER, QA_DARK_PASS);
    await setAppTheme(page, "dark");
  });

  test("positivo: contraste de nav, tablero y Manejo de empleados en dark", async ({
    page,
  }) => {
    await allure.story("qa_dark review");
    await allure.severity("critical");

    await goTo(page, "/dashboard");
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: "Tablero" }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByTestId("dashboard-stat-tenants"),
      4.5,
    );

    await ensureEmployeeForVisibility(page);
    await expectReadableContrast(
      page,
      page.getByRole("heading", {
        name: /Manejo de empleados|Employee management/i,
      }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.locator("[data-testid^=personal-salary-]").first(),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.locator("[data-testid^=personal-monthly-]").first(),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByRole("button", { name: /Acciones|Actions/i }).first(),
      3.5,
    );
  });

  test("positivo: Usuarios y Contabilidad legibles en dark", async ({
    page,
  }) => {
    await allure.story("qa_dark users + earnings");
    await allure.severity("normal");

    await goTo(page, "/usuarios");
    await expect(
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
    ).toBeVisible();
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
      4.5,
    );

    await goTo(page, "/ganancias");
    await expect(
      page.getByRole("heading", { name: /Contabilidad|Accounting|Ganancias/i }),
    ).toBeVisible();
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Contabilidad|Accounting|Ganancias/i }),
      4.5,
    );
    const faltante = page
      .locator('[data-testid^="ganancias-apt-faltante-"]')
      .first();
    await expect(faltante).toBeVisible();
    await expectReadableContrast(page, faltante, 4.5);
  });
});
