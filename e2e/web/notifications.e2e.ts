import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Notificaciones", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Notificaciones");
    await loginAsAdmin(page);
    await goTo(page, "/notificaciones");
    await expect(
      page.getByRole("heading", { name: "Notificaciones" }),
    ).toBeVisible();
  });

  test("positivo: muestra ID único y referencia al contrato de alquiler", async ({
    page,
  }) => {
    await allure.story("ID y texto contractual");
    await allure.severity("critical");

    const idInput = page.getByLabel("ID de notificación");
    await expect(idInput).toBeVisible();
    await expect(idInput).toHaveValue(/^NTF-\d{8}-[0-9A-F]{4}$/);

    await expect(
      page.getByRole("tab", { name: "Aumento", selected: true }),
    ).toBeVisible();
    await expect(page.getByText(/Contrato de Alquiler/i).first()).toBeVisible();
    await expect(
      page.getByText(/aumento anual del 10% del monto de alquiler/i).first(),
    ).toBeVisible();
    await expect(page.getByText(/^Ref\./).first()).toBeVisible();
  });

  test("positivo: cambia a desalojo y actualiza el preview", async ({
    page,
  }) => {
    await allure.story("Tipo desalojo");
    await allure.severity("normal");

    await page.getByRole("tab", { name: "Desalojo" }).click();
    await expect(
      page.getByRole("heading", {
        name: /NOTIFICACIÓN FORMAL DE PETICIÓN DE DESALOJO/i,
      }),
    ).toBeVisible();
    await expect(
      page.getByText(/Petición de desalojo del inmueble/i).first(),
    ).toBeVisible();
    await expect(
      page.getByText(/PLAZO DE GRACIA Y CORTESÍA/i).first(),
    ).toBeVisible();
    await expect(page.getByText(/Ley No\. 4314/i).first()).toBeVisible();
  });

  test("positivo: recalcula nuevo monto al cambiar el porcentaje", async ({
    page,
  }) => {
    await allure.story("Porcentaje y montos");
    await allure.severity("critical");

    const tenant = page.locator("#n-tenant");
    await expect(tenant).not.toHaveValue("");
    const current = page.getByLabel("Monto alquiler actual");
    const next = page.getByLabel("Nuevo monto alquiler");
    await expect(current).not.toHaveValue("");
    await page.locator('input[type="number"][max="100"]').fill("15");
    await expect(next).not.toHaveValue("");
    const cur = Number((await current.inputValue()).replace(/,/g, ""));
    const nxt = Number((await next.inputValue()).replace(/,/g, ""));
    expect(Number.isFinite(cur)).toBeTruthy();
    expect(nxt).toBeGreaterThan(cur);
  });

  test("negativo: /notificaciones sin sesión vuelve a login", async ({
    browser,
  }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/notificaciones");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
