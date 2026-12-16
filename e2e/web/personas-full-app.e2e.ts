import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import type { AppPath } from "./helpers/auth";
import { goTo, loginAs } from "./helpers/auth";
import {
  ALL_APP_PATHS,
  ALL_CHAT_PERSONAS,
  PATH_LANDMARK,
  type ChatPersona,
} from "./helpers/personas";
import { setAppTheme } from "./helpers/theme";

/**
 * Navigate to a path the persona is allowed to open and assert landmark.
 */
async function visitAllowed(
  page: import("@playwright/test").Page,
  path: AppPath,
): Promise<void> {
  await goTo(page, path);
  await expect(page).toHaveURL(
    new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
  );
  await expect(page.getByText(PATH_LANDMARK[path]).first()).toBeVisible();
}

/**
 * Deep-link a forbidden path; expect redirect away from it.
 */
async function assertDenied(
  page: import("@playwright/test").Page,
  path: AppPath,
): Promise<void> {
  await page.goto(path);
  await expect(page).not.toHaveURL(
    new RegExp(`${path.replace(/\//g, "\\/")}(\\?|$)`),
  );
}

test.describe("Panel 15+5 · app completa inicio→fin", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Full-app persona walk");
  });

  for (const persona of ALL_CHAT_PERSONAS) {
    test(`${persona.username} · recorre todas sus pantallas (${persona.paths.length})`, async ({
      page,
    }) => {
      await allure.story(persona.displayName);
      await allure.severity("critical");
      await allure.parameter("focus", persona.focus);
      await allure.parameter("paths", persona.paths.join(", "));

      await loginAs(page, persona.username, persona.password);

      if (persona.username === "qa_dark") await setAppTheme(page, "dark");
      if (persona.username === "qa_light") await setAppTheme(page, "light");
      if (persona.username === "helen" || persona.username === "qa_i18n") {
        await goTo(page, "/configuracion");
        const en = page.getByRole("button", { name: /^EN$|English/i });
        if (await en.isVisible().catch(() => false)) {
          await en.click();
        }
      }

      for (const path of persona.paths) {
        await visitAllowed(page, path);
      }

      const denied = ALL_APP_PATHS.filter((p) => !persona.paths.includes(p));
      for (const path of denied.slice(0, 4)) {
        await assertDenied(page, path);
      }
    });
  }

  test("Mariel · humo funcional módulos críticos", async ({ page }) => {
    await allure.story("Mariel smoke flows");
    await allure.severity("critical");
    const mariel = ALL_CHAT_PERSONAS.find((p) => p.username === "mariel");
    expect(mariel).toBeTruthy();
    await loginAs(page, mariel!.username, mariel!.password);

    await goTo(page, "/recibo");
    await expect(
      page.locator("#r-tenant, #tenant, select").first(),
    ).toBeVisible();

    await goTo(page, "/notificaciones");
    await expect(
      page.getByLabel(/ID de notificación|Notification ID/i),
    ).toBeVisible();

    await goTo(page, "/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeEnabled();
    await expect(
      page.getByRole("button", { name: /Guardar %|Save %/i }),
    ).toBeVisible();

    await goTo(page, "/historial");
    await expect(
      page.getByRole("searchbox").or(page.getByPlaceholder(/Buscar|Search/i)),
    ).toBeVisible();

    await goTo(page, "/pagos");
    await expect(page.getByText(PATH_LANDMARK["/pagos"]).first()).toBeVisible();

    await goTo(page, "/ganancias");
    await expect(
      page.getByText(PATH_LANDMARK["/ganancias"]).first(),
    ).toBeVisible();
    const faltanteLink = page
      .locator('a[data-testid^="ganancias-apt-faltante-"]')
      .first();
    if (await faltanteLink.isVisible().catch(() => false)) {
      await expect(faltanteLink).toHaveAttribute("title", /recibo|receipt/i);
      await faltanteLink.click();
      await expect(page).toHaveURL(/\/recibo\?tenantId=/);
      await goTo(page, "/ganancias");
    }

    await goTo(page, "/inquilinos");
    await expect(
      page
        .getByRole("button", {
          name: /Nuevo|Agregar|Add|Registrar/i,
        })
        .first(),
    ).toBeVisible();

    await goTo(page, "/usuarios");
    await expect(
      page.getByText(PATH_LANDMARK["/usuarios"]).first(),
    ).toBeVisible();
    const marielCell = () => page.getByRole("cell", { name: /^mariel$/i });
    const next = page.getByTestId("usuarios-next");
    for (let i = 0; i < 12; i += 1) {
      if (
        await marielCell()
          .isVisible()
          .catch(() => false)
      )
        break;
      if (!(await next.isEnabled().catch(() => false))) break;
      await next.click();
    }
    await expect(marielCell()).toBeVisible();

    await goTo(page, "/personal");
    await expect(
      page.getByText(PATH_LANDMARK["/personal"]).first(),
    ).toBeVisible();

    await goTo(page, "/acciones");
    await expect(
      page.getByText(PATH_LANDMARK["/acciones"]).first(),
    ).toBeVisible();
  });

  test("Andrés · mora operativa sin admin", async ({ page }) => {
    await allure.story("Andrés mora operator");
    await allure.severity("critical");
    await loginAs(page, "andres", "andres123");
    await goTo(page, "/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeDisabled();
    await expect(
      page.getByRole("button", { name: /Guardar %|Save %/i }),
    ).toHaveCount(0);
    await goTo(page, "/notificaciones");
    await expect(
      page.getByText(PATH_LANDMARK["/notificaciones"]).first(),
    ).toBeVisible();
  });

  test("Carlos · cobros + mora lectura %", async ({ page }) => {
    await allure.story("Carlos cobrador");
    await allure.severity("critical");
    await loginAs(page, "carlos", "carlos123");
    await goTo(page, "/recibo");
    await goTo(page, "/pagos");
    await goTo(page, "/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeDisabled();
    await assertDenied(page, "/ganancias");
    await assertDenied(page, "/usuarios");
  });

  test("Sofía / Diego / Laura / Patricia · sin mora en nav", async ({
    page,
  }) => {
    await allure.story("Restricted personas no mora");
    await allure.severity("normal");
    for (const u of [
      ["sofia", "sofia123"],
      ["diego", "diego123"],
      ["laura", "laura123"],
      ["patricia", "patricia123"],
    ] as const) {
      await loginAs(page, u[0], u[1]);
      await expect(
        page
          .getByRole("navigation", { name: /Secciones|Sections/i })
          .locator('a[href="/notificaciones/mora"]'),
      ).toHaveCount(0);
      await assertDenied(page, "/notificaciones/mora");
    }
  });
});

/** Type helper so ChatPersona stays exported for docs sync. */
export type { ChatPersona };
