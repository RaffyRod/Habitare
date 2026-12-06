import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Historial de recibos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Historial");
    await loginAsAdmin(page);
    await goTo(page, "/historial");
    await expect(
      page.getByRole("heading", { name: "Historial de recibos" }),
    ).toBeVisible();
  });

  test("positivo: muestra listado y filtros", async ({ page }) => {
    await allure.story("Listado y filtros");
    await allure.severity("critical");
    await expect(page.getByRole("searchbox", { name: "Buscar recibos" })).toBeVisible();
    await expect(page.getByLabel("Año")).toBeVisible();
    await expect(page.getByRole("link", { name: "Nuevo recibo" })).toBeVisible();
  });

  test("positivo: buscar por texto no rompe la página", async ({ page }) => {
    await allure.story("Búsqueda");
    await allure.severity("normal");
    await page.getByRole("searchbox", { name: "Buscar recibos" }).fill("Frank");
    await expect(
      page.getByRole("heading", { name: "Historial de recibos" }),
    ).toBeVisible();
  });

  test("negativo: búsqueda sin resultados mantiene UI usable", async ({
    page,
  }) => {
    await allure.story("Búsqueda vacía");
    await allure.severity("normal");
    await page
      .getByRole("searchbox", { name: "Buscar recibos" })
      .fill("zzz-no-existe-e2e-999");
    await expect(
      page.getByRole("heading", { name: "Historial de recibos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("searchbox", { name: "Buscar recibos" }),
    ).toBeEditable();
  });
});
