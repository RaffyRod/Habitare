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
  | "/configuracion";

/** Nav short labels as rendered in AppShell (Desktop). */
const NAV_SHORT: Record<AppPath, string> = {
  "/dashboard": "Dashboard",
  "/inquilinos": "Inquilinos",
  "/contratos": "Contratos",
  "/recibo": "Recibo",
  "/notificaciones": "Notificaciones",
  "/historial": "Historial",
  "/pagos": "Pagos",
  "/mantenimientos": "Inversión",
  "/configuracion": "Config",
};

/**
 * Logs in as admin and waits for Dashboard (skips first-run setup if shown).
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  await page.goto("/login");
  await page.getByLabel("Usuario").fill(ADMIN_USER);
  await page.getByLabel("Contraseña").fill(ADMIN_PASS);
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
 * Client-side nav after login (auth is in-memory; full reload would drop session).
 */
export async function goTo(page: Page, path: AppPath): Promise<void> {
  const short = NAV_SHORT[path];
  await page
    .getByRole("navigation", { name: "Secciones" })
    .getByRole("link", { name: short, exact: true })
    .click();
  await expect(page).toHaveURL(
    new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
  );
}
