import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  ADMIN_PASS,
  ADMIN_USER,
  goTo,
  loginAs,
  OPERATOR_PASS,
  OPERATOR_USER,
  QA_DARK_PASS,
  QA_DARK_USER,
  QA_LIGHT_PASS,
  QA_LIGHT_USER,
  QA_OPERATOR_PASS,
  QA_OPERATOR_USER,
  QA_SUBADMIN_PASS,
  QA_SUBADMIN_USER,
  SUBADMIN_PASS,
  SUBADMIN_USER,
  SUPERADMIN_PASS,
  SUPERADMIN_USER,
} from "./helpers/auth";

const MORA_HEADING = /Cola de mora|Late-fee queue/i;
const CONFIG_PCT = /Configuración · % de mora|Settings · late-fee %/i;
const TRACK_TITLE = /Moras · seguimiento|Late fees · tracking/i;

/**
 * Opens Cola de mora and asserts core chrome is visible.
 */
async function openMora(page: import("@playwright/test").Page): Promise<void> {
  await goTo(page, "/mora");
  await expect(page.getByRole("heading", { name: MORA_HEADING })).toBeVisible();
  await expect(page.getByText(CONFIG_PCT)).toBeVisible();
  await expect(page.getByText(TRACK_TITLE)).toBeVisible();
}

test.describe("Cola de mora · multi-rol", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Cola de mora");
  });

  for (const actor of [
    { user: ADMIN_USER, pass: ADMIN_PASS, label: "admin" },
    { user: SUPERADMIN_USER, pass: SUPERADMIN_PASS, label: "superadmin" },
    { user: QA_LIGHT_USER, pass: QA_LIGHT_PASS, label: "qa_light" },
    { user: QA_DARK_USER, pass: QA_DARK_PASS, label: "qa_dark" },
  ] as const) {
    test(`positivo: ${actor.label} abre /mora y ve config %`, async ({
      page,
    }) => {
      await allure.story(`Acceso privilegiado ${actor.label}`);
      await allure.severity("critical");

      await loginAs(page, actor.user, actor.pass);
      await openMora(page);
      await expect(
        page.getByRole("button", { name: /Guardar %|Save %/i }),
      ).toBeVisible();
      await expect(page.locator("#mora-pct")).toBeEnabled();
    });
  }

  for (const actor of [
    { user: OPERATOR_USER, pass: OPERATOR_PASS, label: "operator" },
    { user: SUBADMIN_USER, pass: SUBADMIN_PASS, label: "subadmin" },
    { user: QA_OPERATOR_USER, pass: QA_OPERATOR_PASS, label: "qa_operator" },
    { user: QA_SUBADMIN_USER, pass: QA_SUBADMIN_PASS, label: "qa_subadmin" },
  ] as const) {
    test(`positivo: ${actor.label} abre /mora en solo lectura de %`, async ({
      page,
    }) => {
      await allure.story(`Acceso operativo ${actor.label}`);
      await allure.severity("critical");

      await loginAs(page, actor.user, actor.pass);
      await openMora(page);
      await expect(
        page.getByRole("button", { name: /Guardar %|Save %/i }),
      ).toHaveCount(0);
      await expect(page.locator("#mora-pct")).toBeDisabled();
      await expect(page.getByText(/Solo lectura|Read-only/i)).toBeVisible();
    });
  }

  test("negativo: operator no puede PUT mora-percent sin rol privilegiado", async ({
    request,
  }) => {
    await allure.story("ACL API % mora");
    await allure.severity("critical");

    const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: QA_OPERATOR_USER, password: QA_OPERATOR_PASS },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };

    const res = await request.put(
      "http://127.0.0.1:8787/api/settings/mora-percent",
      {
        headers: { Authorization: `Bearer ${token}` },
        data: { moraPercent: 9, adminPassword: QA_OPERATOR_PASS },
      },
    );
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("negativo: /mora sin sesión vuelve a login", async ({ browser }) => {
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    const context = await browser.newContext();
    const page = await context.newPage();
    await page.goto("http://localhost:5173/mora");
    await expect(
      page.getByRole("button", { name: /Iniciar sesión|Sign in/i }),
    ).toBeVisible();
    await context.close();
  });
});
