import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { ADMIN_PASS, ADMIN_USER, loginAsAdmin } from "./helpers/auth";

test.describe("Auth / Login", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Auth");
  });

  test("positivo: admin inicia sesión y llega al Dashboard", async ({
    page,
  }) => {
    await allure.story("Login válido");
    await allure.severity("critical");
    await loginAsAdmin(page);
    await expect(page.getByRole("link", { name: "Dashboard" })).toBeVisible();
  });

  test("negativo: rechaza contraseña incorrecta", async ({ page }) => {
    await allure.story("Login inválido");
    await allure.severity("critical");
    await page.goto("/login");
    await page.getByRole("textbox", { name: "Usuario" }).fill(ADMIN_USER);
    await page.locator("#pass").fill("clave-incorrecta");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Habitare" })).toBeVisible();
  });

  test("negativo: rechaza usuario inexistente", async ({ page }) => {
    await allure.story("Usuario inexistente");
    await allure.severity("normal");
    await page.goto("/login");
    await page.getByRole("textbox", { name: "Usuario" }).fill("no-existe-e2e");
    await page.locator("#pass").fill(ADMIN_PASS);
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page.getByRole("alert")).toBeVisible();
  });
});
