import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Gastos legales (Inversión)", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Gastos legales");
    await loginAsAdmin(page);
    await goTo(page, "/mantenimientos");
    await expect(
      page.getByRole("heading", { name: "Inversión", exact: true }),
    ).toBeVisible();
  });

  test("positivo: cambia a Gastos legales y muestra composer", async ({
    page,
  }) => {
    await allure.story("Tab legales");
    await allure.severity("critical");

    await page
      .getByRole("tablist", { name: "Tipo de inversión" })
      .getByRole("tab", { name: /Gastos legales/i })
      .click();

    await expect(
      page.getByRole("button", { name: "Nuevo gasto legal" }),
    ).toBeVisible();
    await expect(page.getByText("Este mes").first()).toBeVisible();
    await expect(page.getByText("Casos abiertos").first()).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Registrar por inquilino" }),
    ).toBeVisible();
    await expect(page.locator("#legal-tenant")).toBeVisible();
    await expect(page.locator("#legal-detail")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Guardar gasto" }),
    ).toBeVisible();
  });

  test("positivo: registra un gasto legal y lo lista", async ({ page }) => {
    await allure.story("Alta gasto legal");
    await allure.severity("critical");

    await page
      .getByRole("tablist", { name: "Tipo de inversión" })
      .getByRole("tab", { name: /Gastos legales/i })
      .click();

    const detail = `E2E honorarios ${Date.now()}`;
    await page.getByLabel("Detalle").fill(detail);
    await page.getByLabel("Monto (RD$)").fill("1500.50");
    await page.getByRole("button", { name: "Guardar gasto" }).click();

    await expect(page.getByRole("heading", { name: detail })).toBeVisible();
    await expect(page.getByText(/RD\$/).first()).toBeVisible();
  });

  test("negativo: Guardar gasto permanece deshabilitado sin detalle", async ({
    page,
  }) => {
    await allure.story("Validación composer");
    await allure.severity("normal");

    await page
      .getByRole("tablist", { name: "Tipo de inversión" })
      .getByRole("tab", { name: /Gastos legales/i })
      .click();

    await page.getByLabel("Detalle").fill("");
    await expect(
      page.getByRole("button", { name: "Guardar gasto" }),
    ).toBeDisabled();
  });
});
