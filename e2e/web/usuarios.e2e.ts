import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  goTo,
  loginAsAdmin,
  QA_DARK_USER,
  QA_LIGHT_USER,
} from "./helpers/auth";

test.describe("Usuarios", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Usuarios");
    await loginAsAdmin(page);
    await goTo(page, "/usuarios");
  });

  test("positivo: lista usuarios seed incl. qa_light y qa_dark", async ({
    page,
  }) => {
    await allure.story("Listado seed QA theme");
    await allure.severity("critical");

    await expect(
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
    ).toBeVisible();
    await expect(page.getByText(QA_LIGHT_USER)).toBeVisible();
    await expect(page.getByText(QA_DARK_USER)).toBeVisible();
    await expect(page.getByText(/QA Light Mode/i)).toBeVisible();
    await expect(page.getByText(/QA Dark Mode/i)).toBeVisible();
  });

  test("negativo: /usuarios sin sesión vuelve a login", async ({ browser }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/usuarios");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
    await context.close();
  });
});
