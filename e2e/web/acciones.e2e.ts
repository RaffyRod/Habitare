import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Historial de acciones", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Acciones");
    await loginAsAdmin(page);
    await goTo(page, "/acciones");
    await expect(
      page.getByRole("heading", { name: "Historial de acciones" }),
    ).toBeVisible();
  });

  test("positivo: muestra KPIs y filtros de auditoría", async ({ page }) => {
    await allure.story("Listado admin");
    await allure.severity("critical");

    await expect(page.getByText("Solo administrador")).toBeVisible();
    await expect(page.getByText("Hoy").first()).toBeVisible();
    await expect(page.getByText("Esta semana").first()).toBeVisible();
    await expect(page.getByText("Eliminaciones").first()).toBeVisible();
    await expect(page.getByLabel("Buscar")).toBeVisible();
    await expect(page.locator("#audit-action")).toBeVisible();
    await expect(page.locator("#audit-entity")).toBeVisible();
  });

  test("positivo: búsqueda no rompe la página", async ({ page }) => {
    await allure.story("Búsqueda");
    await allure.severity("normal");

    await page.getByLabel("Buscar").fill("admin");
    await expect(
      page.getByRole("heading", { name: "Historial de acciones" }),
    ).toBeVisible();
  });

  test("negativo: /acciones sin sesión vuelve a login", async ({ browser }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/acciones");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
