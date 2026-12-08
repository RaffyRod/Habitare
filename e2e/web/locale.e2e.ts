import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { ADMIN_PASS, ADMIN_USER } from "./helpers/auth";
import {
  copyFor,
  expectScreenCopy,
  goToLocalized,
  screenMatrix,
  seedLocale,
  switchLanguageInConfig,
} from "./helpers/locale";

async function loginWithCopy(
  page: import("@playwright/test").Page,
  copy: ReturnType<typeof copyFor>,
): Promise<void> {
  await page.goto("/login");
  await expect(page.getByRole("heading", { name: "Habitare" })).toBeVisible();
  await page
    .getByRole("textbox", { name: copy.t("login.username") })
    .fill(ADMIN_USER);
  await page.locator("#pass").fill(ADMIN_PASS);
  await page.getByRole("button", { name: copy.t("login.submit") }).click();

  const setupSkip = page.getByRole("button", {
    name: copy.t("pages.setup.skip"),
  });
  const dashboard = page.getByRole("heading", {
    name: copy.t("pages.dashboard.title"),
  });
  await expect(setupSkip.or(dashboard)).toBeVisible();
  if (await setupSkip.isVisible()) {
    await setupSkip.click();
  }
  await expect(dashboard).toBeVisible();
}

test.describe("Locale ES/EN", () => {
  test("positivo: login y nav en español por defecto", async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("i18n");
    await allure.story("Default ES");
    await allure.severity("critical");

    const es = copyFor("es");
    await seedLocale(page, "es");
    await loginWithCopy(page, es);

    await expect(
      page.getByRole("navigation", { name: es.t("nav.sections") }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: es.t("nav.tenantsShort"), exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(es.t("pages.dashboard.statTenants"), { exact: true }),
    ).toBeVisible();
  });

  test("positivo: login en inglés con locale sembrado", async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("i18n");
    await allure.story("Seed EN");
    await allure.severity("critical");

    const en = copyFor("en");
    await seedLocale(page, "en");
    await loginWithCopy(page, en);

    await expect(
      page.getByRole("navigation", { name: en.t("nav.sections") }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: en.t("nav.tenantsShort"), exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(en.t("pages.dashboard.statTenants"), { exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText("Inquilinos activos", { exact: true }),
    ).toHaveCount(0);
  });

  test("positivo: toggle Config propagates EN to all screens, tables and actions", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("i18n");
    await allure.story("Toggle EN coverage");
    await allure.severity("blocker");

    const es = copyFor("es");
    const en = copyFor("en");
    await seedLocale(page, "es");
    await loginWithCopy(page, es);

    await switchLanguageInConfig(page, "en", es);

    await expect(
      page.getByRole("heading", { name: en.t("config.title") }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: en.t("nav.sections") }),
    ).toBeVisible();

    for (const screen of screenMatrix(en)) {
      await allure.step(`EN · ${screen.path}`, async () => {
        await goToLocalized(page, screen.path, en, screen.via);
        await expectScreenCopy(page, screen, en);
      });
    }
  });

  test("positivo: volver a español restaura copy ES en shell y Config", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("i18n");
    await allure.story("Toggle back to ES");
    await allure.severity("critical");

    const es = copyFor("es");
    const en = copyFor("en");
    await seedLocale(page, "en");
    await loginWithCopy(page, en);
    await switchLanguageInConfig(page, "es", en);

    await expect(
      page.getByRole("heading", { name: es.t("config.title") }),
    ).toBeVisible();
    await expect(
      page.getByRole("navigation", { name: es.t("nav.sections") }),
    ).toBeVisible();
    await expect(
      page.getByRole("link", { name: es.t("nav.tenantsShort"), exact: true }),
    ).toBeVisible();
    await expect(
      page.getByText(es.t("config.landlordTitle"), { exact: true }),
    ).toBeVisible();
  });

  test("positivo: ES e EN al 100% en pantallas (copy + sin mezclar idiomas)", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("i18n");
    await allure.story("Full bilingual coverage");
    await allure.severity("blocker");

    const es = copyFor("es");
    const en = copyFor("en");
    const spanishOnly = [
      "Inquilinos activos",
      "Configuración",
      "Usuarios y permisos",
      "Historial de acciones",
      "Datos del arrendador",
      "Mostrar contraseña",
    ];
    const englishOnly = [
      "Active tenants",
      "Settings",
      "Users & permissions",
      "Action history",
      "Landlord details",
      "Show password",
    ];

    await seedLocale(page, "es");
    await loginWithCopy(page, es);
    for (const screen of screenMatrix(es)) {
      await allure.step(`ES · ${screen.path}`, async () => {
        await goToLocalized(page, screen.path, es, screen.via);
        await expectScreenCopy(page, screen, es);
        for (const phrase of englishOnly) {
          await expect(page.getByText(phrase, { exact: true })).toHaveCount(0);
        }
      });
    }

    await switchLanguageInConfig(page, "en", es);
    for (const screen of screenMatrix(en)) {
      await allure.step(`EN · ${screen.path}`, async () => {
        await goToLocalized(page, screen.path, en, screen.via);
        await expectScreenCopy(page, screen, en);
        for (const phrase of spanishOnly) {
          await expect(page.getByText(phrase, { exact: true })).toHaveCount(0);
        }
      });
    }
  });
});
