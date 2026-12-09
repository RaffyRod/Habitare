import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const ADMIN_USER = "admin";
export const ADMIN_PASS = "admin123";

export type AppPath =
  | "/dashboard"
  | "/inquilinos"
  | "/contratos"
  | "/recibo"
  | "/notificaciones"
  | "/historial"
  | "/pagos"
  | "/mantenimientos"
  | "/ganancias"
  | "/configuracion"
  | "/acciones";

/** Account-menu destinations (avatar dropdown). */
const ACCOUNT_MENU: Partial<Record<AppPath, string | RegExp>> = {
  "/ganancias": /Contabilidad|Accounting|Ganancias|Earnings/i,
  "/configuracion": /Configuración|Settings|Configuration/i,
  "/acciones": /Historial de acciones|Action history|Audit/i,
};

/**
 * Opens the account / avatar menu in the header.
 */
export async function openAccountMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Cuenta/i }).click();
}

/**
 * Logs in as admin and waits for Dashboard (skips first-run setup if shown).
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/login");
  await page.evaluate(() => {
    sessionStorage.removeItem("habitare-auth-session");
  });
  await page.goto("/login");
  await page.getByRole("textbox", { name: "Usuario" }).fill(ADMIN_USER);
  await page.locator("#pass").fill(ADMIN_PASS);
  await page.getByRole("button", { name: "Iniciar sesión" }).click();

  const setupSkip = page.getByRole("button", { name: "Omitir por ahora" });
  const dashboard = page.getByRole("heading", { name: "Dashboard" });
  await expect(setupSkip.or(dashboard)).toBeVisible();
  if (await setupSkip.isVisible()) {
    await setupSkip.click();
  }
  await expect(dashboard).toBeVisible();
}

/**
 * Client-side nav after login (prefers SPA clicks; session also survives reload via sessionStorage).
 */
export async function goTo(page: Page, path: AppPath): Promise<void> {
  const accountLabel = ACCOUNT_MENU[path];
  if (accountLabel) {
    await openAccountMenu(page);
    await page.getByRole("menuitem", { name: accountLabel }).click();
  } else {
    // Prefer href: aria-label is the full nav title (short text is aria-hidden).
    await page
      .getByRole("navigation", { name: /Secciones|Sections/i })
      .locator(`a[href="${path}"]`)
      .click();
  }
  await expect(page).toHaveURL(
    new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
  );
}
