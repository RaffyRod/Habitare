import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

export const ADMIN_USER = "admin";
export const ADMIN_PASS = "admin123";

/** Seeded QA reviewer focused on light-mode visibility. */
export const QA_LIGHT_USER = "qa_light";
export const QA_LIGHT_PASS = "qa_light123";

/** Seeded QA reviewer focused on dark-mode visibility. */
export const QA_DARK_USER = "qa_dark";
export const QA_DARK_PASS = "qa_dark123";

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
  | "/acciones"
  | "/personal"
  | "/usuarios";

/** Account-menu destinations (avatar dropdown). */
const ACCOUNT_MENU: Partial<Record<AppPath, string | RegExp>> = {
  "/ganancias": /Contabilidad|Accounting|Ganancias|Earnings/i,
  "/configuracion": /Configuración|Settings|Configuration/i,
  "/acciones": /Historial de acciones|Action history|Audit/i,
  "/personal": /Personal|Staff/i,
  "/usuarios": /Usuarios|Users/i,
};

/**
 * Opens the account / avatar menu in the header.
 */
export async function openAccountMenu(page: Page): Promise<void> {
  await page.getByRole("button", { name: /Cuenta|Account/i }).click();
}

type LoginSession = {
  token: string;
  user: {
    id: string;
    username: string;
    displayName: string;
    email: string | null;
    role: string;
    permissions: string[];
  };
};

/**
 * Obtains a JWT session from the API (avoids UI login rate-limit flakes).
 */
export async function fetchLoginSession(
  request: APIRequestContext,
  username: string,
  password: string,
): Promise<LoginSession> {
  const res = await request.post("http://127.0.0.1:8787/api/auth/login", {
    data: { username, password },
  });
  expect(res.ok(), `login ${username} failed: ${res.status()}`).toBeTruthy();
  return (await res.json()) as LoginSession;
}

/**
 * Logs in with username/password and lands on Dashboard.
 */
export async function loginAs(
  page: Page,
  username: string,
  password: string,
): Promise<void> {
  const session = await fetchLoginSession(page.request, username, password);
  await page.goto("/login");
  await page.evaluate(
    ({ token, user }) => {
      sessionStorage.setItem(
        "habitare-auth-session",
        JSON.stringify({ token, user }),
      );
    },
    { token: session.token, user: session.user },
  );
  await page.goto("/dashboard");

  const setupSkip = page.getByRole("button", {
    name: /Omitir por ahora|Skip for now/i,
  });
  const dashboard = page.getByRole("heading", {
    name: /Tablero|Dashboard/i,
  });
  await expect(setupSkip.or(dashboard)).toBeVisible();
  if (await setupSkip.isVisible()) {
    await setupSkip.click();
  }
  await expect(dashboard).toBeVisible();
}

/**
 * Logs in as admin and waits for Dashboard (skips first-run setup if shown).
 */
export async function loginAsAdmin(page: Page): Promise<void> {
  await loginAs(page, ADMIN_USER, ADMIN_PASS);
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
    await page
      .getByRole("navigation", { name: /Secciones|Sections/i })
      .locator(`a[href="${path}"]`)
      .click();
  }
  await expect(page).toHaveURL(
    new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
  );
}
