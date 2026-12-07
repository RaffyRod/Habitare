import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Ganancias", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Ganancias");
    await loginAsAdmin(page);
    await goTo(page, "/ganancias");
    await expect(
      page.getByRole("heading", { name: "Ganancias" }),
    ).toBeVisible();
  });

  test("positivo: muestra dúo neto + egresos y tabla de apartamentos", async ({
    page,
  }) => {
    await allure.story("E1 dúo y tabla");
    await allure.severity("critical");

    await expect(
      page.getByRole("heading", { name: "Ganancia neta" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Total egresos" }),
    ).toBeVisible();
    await expect(page.getByText("Mant. aptos").first()).toBeVisible();
    await expect(page.getByText("Mant. áreas").first()).toBeVisible();
    await expect(page.getByText("Legales").first()).toBeVisible();

    await expect(
      page.getByRole("heading", { name: "Apartamentos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Apto" }),
    ).toBeVisible();
    await expect(
      page.getByRole("columnheader", { name: "Neto" }),
    ).toBeVisible();
  });

  test("positivo: cambia a año entero y muestra chip de 12 meses", async ({
    page,
  }) => {
    await allure.story("Alcance año");
    await allure.severity("critical");

    await page.getByRole("tab", { name: "Año entero" }).click();
    await expect(page.getByRole("tab", { name: "Año entero" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    await expect(
      page.getByText(/Valores de los 12 meses/i).first(),
    ).toBeVisible();
    await expect(page.getByLabel("Mes")).toBeDisabled();
  });

  test("positivo: selector de mes vuelve a habilitarse en alcance Mes", async ({
    page,
  }) => {
    await allure.story("Alcance mes");
    await allure.severity("normal");

    await page.getByRole("tab", { name: "Año entero" }).click();
    await page.getByRole("tab", { name: "Mes", exact: true }).click();
    await expect(page.getByLabel("Mes")).toBeEnabled();
    await expect(
      page.getByRole("heading", { name: "Ganancia neta" }),
    ).toBeVisible();
  });

  test("negativo: /ganancias sin sesión vuelve a login", async ({
    browser,
  }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/ganancias");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
