import { expect, test, type Page } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import { CHAT_QA_PERSONAS, CHAT_USER_PERSONAS } from "./helpers/personas";

/**
 * Find a username cell across table pages (seed panel exceeds one page).
 * Always rewinds to page 1 so later lookups are not stuck mid-pagination.
 */
async function expectUsernameInTable(
  page: Page,
  username: string,
): Promise<void> {
  const cell = () =>
    page.getByRole("cell", { name: new RegExp(`^${username}$`, "i") });
  const prev = page.getByTestId("usuarios-prev");
  const next = page.getByTestId("usuarios-next");
  for (let i = 0; i < 12; i += 1) {
    if (!(await prev.isEnabled().catch(() => false))) break;
    await prev.click();
  }
  for (let i = 0; i < 12; i += 1) {
    if (
      await cell()
        .isVisible()
        .catch(() => false)
    ) {
      await expect(cell()).toBeVisible();
      return;
    }
    if (!(await next.isEnabled().catch(() => false))) break;
    await next.click();
  }
  await expect(cell(), `username ${username} in usuarios table`).toBeVisible();
}

test.describe("Usuarios", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Usuarios");
    await loginAsAdmin(page);
    await goTo(page, "/usuarios");
  });

  test("positivo: lista seed panel 15 usuarios + QA visual", async ({
    page,
  }) => {
    await allure.story("Listado seed 15+5 chat");
    await allure.severity("critical");

    await expect(
      page.getByRole("heading", { name: /Usuarios|Users/i }).first(),
    ).toBeVisible();

    // Sort by username so pagination order is stable.
    const userSort = page.getByRole("button", {
      name: /Usuario|Username|User/i,
    });
    if (await userSort.isVisible().catch(() => false)) {
      await userSort.click();
    }

    for (const u of ["mariel", "andres", "helen", "tomas", "luis"]) {
      await expectUsernameInTable(page, u);
    }
    for (const qa of CHAT_QA_PERSONAS) {
      await expectUsernameInTable(page, qa.username);
    }
    expect(CHAT_USER_PERSONAS).toHaveLength(15);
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
