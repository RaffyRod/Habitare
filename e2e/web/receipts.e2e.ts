import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Recibos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Recibos");
    await loginAsAdmin(page);
    await goTo(page, "/recibo");
  });

  test("positivo: abre pantalla de generar recibo", async ({ page }) => {
    await allure.story("UI generar recibo");
    await allure.severity("critical");
    await expect(page.getByLabel("Fecha inicio período")).toBeVisible();
    await expect(page.getByLabel("Fecha final período")).toBeVisible();
    await expect(page.getByLabel("Fecha inicio período")).toHaveValue("");
    await expect(page.getByLabel("Fecha final período")).toHaveValue("");
    await expect(page.getByRole("button", { name: /Imprimir/i })).toBeVisible();
  });

  test("positivo: selecciona inquilino y muestra montos", async ({ page }) => {
    await allure.story("Seleccionar inquilino");
    await allure.severity("critical");
    const tenantSelect = page.getByLabel(/Buscar inquilino/i);
    await expect(tenantSelect).toBeVisible();
    await tenantSelect.selectOption({ index: 1 });
    await expect(page.getByLabel("Pago de alquiler")).not.toHaveValue("");
  });


  test("negativo: /recibo sin sesión redirige a login", async ({ browser }) => {
    await allure.story("Guard de sesión recibo");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/recibo");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
