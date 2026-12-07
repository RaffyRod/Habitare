import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Mantenimientos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Mantenimientos");
    await loginAsAdmin(page);
    await goTo(page, "/mantenimientos");
    await expect(
      page.getByRole("heading", { name: "Inversión", exact: true }),
    ).toBeVisible();
  });

  test("positivo: muestra Registro y Tablero", async ({ page }) => {
    await allure.story("Vistas Registro/Tablero");
    await allure.severity("critical");
    await expect(
      page
        .getByRole("tablist", { name: "Tipo de inversión" })
        .getByRole("tab", { name: /Mantenimientos/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Registro", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Tablero", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Ocultar formulario|Registrar gasto/i }),
    ).toBeVisible();
  });

  test("positivo: abre Tablero kanban", async ({ page }) => {
    await allure.story("Kanban");
    await allure.severity("critical");
    await page
      .getByRole("button", { name: "Tablero", exact: true })
      .first()
      .click();
    await expect(page.getByText(/Por hacer/i).first()).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Nuevo registro/i }),
    ).toBeVisible();
  });

  test("negativo: formulario visible sin enviar basura", async ({ page }) => {
    await allure.story("Formulario vacío");
    await allure.severity("normal");
    await page
      .getByRole("button", { name: "Registro", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: /Registrar gasto/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Inversión", exact: true }),
    ).toBeVisible();
  });
});
