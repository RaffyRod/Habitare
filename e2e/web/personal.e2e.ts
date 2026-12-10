import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { ADMIN_PASS, goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Manejo de empleados", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Manejo de empleados");
    await loginAsAdmin(page);
    await goTo(page, "/personal");
    await expect(page.getByTestId("personal-page")).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: /Manejo de empleados|Employee management/i,
      }),
    ).toBeVisible();
  });

  test("positivo: lista empleados, horario y monto de salario visibles", async ({
    page,
  }) => {
    await allure.story("Listado y visibilidad de salario");
    await allure.severity("critical");

    await expect(
      page.getByRole("button", { name: /Registrar empleado|Add employee/i }),
    ).toBeVisible();
    await expect(page.getByText(/Horario/i).first()).toBeVisible();
    await expect(page.getByTestId("personal-payroll")).toBeVisible();

    const salary = page.locator("[data-testid^=personal-salary-]").first();
    if (await salary.count()) {
      await expect(salary).toBeVisible();
      await expect(salary).toHaveText(/RD\$/);
    }
  });

  test("positivo: registra empleado con horario lun-vie", async ({ page }) => {
    await allure.story("Alta empleado");
    await allure.severity("critical");

    const name = `E2E Empleado ${Date.now()}`;
    await page
      .getByRole("button", { name: /Registrar empleado|Add employee/i })
      .click();
    await expect(page.getByTestId("personal-form")).toBeVisible();
    await page.locator("#emp-name").fill(name);
    await page.locator("#emp-role").fill("Portero E2E");
    await page.locator("#emp-salary").fill("18000");
    await page.locator("#emp-schedule").selectOption("mon_fri");
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    const row = page.locator("tr", { hasText: name });
    await expect(row).toBeVisible();
    await expect(row.getByText(/Lunes a viernes|Monday–Friday/i)).toBeVisible();
  });

  test("positivo: editar requiere contraseña admin", async ({ page }) => {
    await allure.story("Edición con password");
    await allure.severity("critical");

    const name = `E2E Edit ${Date.now()}`;
    await page
      .getByRole("button", { name: /Registrar empleado|Add employee/i })
      .click();
    await page.locator("#emp-name").fill(name);
    await page.locator("#emp-role").fill("Vigilante");
    await page.locator("#emp-salary").fill("12000");
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    await expect(page.getByText(name)).toBeVisible();

    const row = page.locator("tr", { hasText: name });
    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page.getByRole("menuitem", { name: /Editar|Edit/i }).click();
    await expect(page.getByTestId("personal-form")).toBeVisible();
    await expect(page.locator("#emp-edit-pass")).toBeVisible();
    await page.locator("#emp-role").fill("Vigilante nocturno");
    await page.locator("#emp-edit-pass").fill(ADMIN_PASS);
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    await expect(
      page.locator("tr", { hasText: name }).getByText("Vigilante nocturno"),
    ).toBeVisible();
  });

  test("positivo: menú Acciones abre Desvincular y Eliminar con password", async ({
    page,
  }) => {
    await allure.story("Menú Acciones");
    await allure.severity("critical");

    const name = `E2E Leave ${Date.now()}`;
    await page
      .getByRole("button", { name: /Registrar empleado|Add employee/i })
      .click();
    await page.locator("#emp-name").fill(name);
    await page.locator("#emp-role").fill("Auxiliar");
    await page.locator("#emp-salary").fill("9000");
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    await expect(page.getByText(name)).toBeVisible();

    const row = page.locator("tr", { hasText: name });
    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page
      .getByRole("menuitem", { name: /Desvincular|End employment/i })
      .click();
    await expect(page.getByTestId("personal-leave-form")).toBeVisible();
    await expect(page.locator("#leave-pass")).toBeVisible();
    await page.getByRole("button", { name: /Cancelar|Cancel/i }).click();

    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page.getByRole("menuitem", { name: /Eliminar|Delete/i }).click();
    await expect(page.getByTestId("personal-delete-form")).toBeVisible();
    await expect(page.locator("#emp-del-pass")).toBeVisible();
    await page.locator("#emp-del-pass").fill(ADMIN_PASS);
    await page
      .getByRole("button", { name: /Confirmar eliminación|Confirm delete/i })
      .click();
    await expect(page.getByText(name)).toHaveCount(0);
  });

  test("positivo: vacaciones cuentan días laborales según horario", async ({
    page,
  }) => {
    await allure.story("Vacaciones por horario");
    await allure.severity("critical");

    const name = `E2E Vac ${Date.now()}`;
    await page
      .getByRole("button", { name: /Registrar empleado|Add employee/i })
      .click();
    await page.locator("#emp-name").fill(name);
    await page.locator("#emp-role").fill("Limpieza");
    await page.locator("#emp-salary").fill("8000");
    await page.locator("#emp-schedule").selectOption("mon_fri");
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    await expect(page.getByText(name)).toBeVisible();

    await page.getByRole("tab", { name: /Vacaciones|Time off/i }).click();
    await page
      .getByRole("button", { name: /Asignar vacaciones|Assign time off/i })
      .click();
    await expect(page.getByTestId("personal-vacation-form")).toBeVisible();
    await page.locator("#vac-emp").selectOption({ label: name });
    await page.locator("#vac-from").fill("2026-12-09");
    await page.locator("#vac-to").fill("2026-12-31");
    const daysField = page
      .getByTestId("personal-vacation-form")
      .locator("input[readonly]")
      .first();
    await expect(daysField).toHaveValue(/17/);
    await page.getByRole("button", { name: /Guardar|Save/i }).click();
    await expect(
      page
        .locator("tr", { hasText: name })
        .getByText(/17 días laborales|17 workdays/i),
    ).toBeVisible();
  });

  test("negativo: /personal sin sesión vuelve a login", async ({ browser }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/personal");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
