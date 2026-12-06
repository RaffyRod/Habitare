import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Pagos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Pagos");
    await loginAsAdmin(page);
    await goTo(page, "/pagos");
    await expect(
      page.getByRole("heading", { name: "Historial de pagos" }),
    ).toBeVisible();
  });

  test("positivo: muestra controles de alcance y detalle", async ({
    page,
  }) => {
    await allure.story("UI historial pagos");
    await allure.severity("critical");
    await expect(page.getByText("Generar historial")).toBeVisible();
    await expect(page.getByText("Detalle mes a mes")).toBeVisible();
    await expect(page.getByRole("link", { name: /Registrar/i })).toBeVisible();
  });

  test("positivo: cambia alcance a Todo el residencial", async ({ page }) => {
    await allure.story("Alcance residencial");
    await allure.severity("normal");
    await page.getByRole("combobox").first().selectOption({ label: "Todo el residencial" });
    await expect(
      page.getByRole("heading", { name: "Detalle mes a mes" }),
    ).toBeVisible();
  });


  test("negativo: página permanece usable sin acciones extra", async ({
    page,
  }) => {
    await allure.story("Sin acción destructiva");
    await allure.severity("minor");
    await expect(
      page.getByRole("heading", { name: "Historial de pagos" }),
    ).toBeVisible();
    await expect(page.getByText("Línea de tiempo")).toBeVisible();
  });
});
