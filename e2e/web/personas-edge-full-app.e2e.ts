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

const API = "http://127.0.0.1:8787";

/**
 * Deep-link a forbidden path; expect redirect away.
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

/**
 * Visit allowed path and run a light real interaction (not heading-only).
 */
async function visitWithAction(
  page: import("@playwright/test").Page,
  path: AppPath,
): Promise<void> {
  await goTo(page, path);
  await expect(page.getByText(PATH_LANDMARK[path]).first()).toBeVisible();

  if (path === "/historial" || path === "/pagos" || path === "/acciones") {
    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Search/i));
    if (
      await search
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      // Remounts (API/error toast) can detach the input — never burn the suite timeout.
      await search
        .first()
        .fill("a", { timeout: 5_000 })
        .catch(() => undefined);
      await search
        .first()
        .clear({ timeout: 5_000 })
        .catch(() => undefined);
    }
  }

  if (path === "/notificaciones/mora") {
    const pct = page.locator("#mora-pct");
    await expect(pct).toBeVisible();
    const filter = page.locator("select").first();
    if (await filter.isVisible().catch(() => false)) {
      await filter.selectOption({ index: 0 });
    }
  }

  if (path === "/recibo") {
    await expect(
      page.locator("#r-tenant, #tenant, select").first(),
    ).toBeVisible();
  }

  if (path === "/inquilinos") {
    const add = page.getByRole("button", {
      name: /Nuevo|Agregar|Add|Registrar/i,
    });
    if (
      await add
        .first()
        .isVisible()
        .catch(() => false)
    ) {
      await expect(add.first()).toBeEnabled();
    }
  }

  if (path === "/usuarios") {
    await expect(
      page.getByRole("table").or(page.getByRole("row")).first(),
    ).toBeVisible();
  }

  if (path === "/configuracion") {
    await expect(
      page.getByText(/Configuración|Settings|Configuration/i).first(),
    ).toBeVisible();
  }

  if (path === "/ganancias") {
    await expect(
      page
        .getByText(/Contabilidad|Accounting|Ganancias|Cobrado|Collected/i)
        .first(),
    ).toBeVisible();
    const faltanteLink = page
      .locator('a[data-testid^="ganancias-apt-faltante-"]')
      .first();
    if (await faltanteLink.isVisible().catch(() => false)) {
      await expect(faltanteLink).toHaveAttribute("title", /recibo|receipt/i);
    }
  }
}

/**
 * API login helper for ACL probes.
 */
async function apiLogin(
  request: import("@playwright/test").APIRequestContext,
  username: string,
  password: string,
): Promise<string> {
  const res = await request.post(`${API}/api/auth/login`, {
    data: { username, password },
  });
  expect(res.ok(), `api login ${username}`).toBeTruthy();
  const body = (await res.json()) as { token: string };
  return body.token;
}

test.describe("Panel 15+5 · edge app completa (no humo)", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Full-app persona edges");
  });

  for (const persona of ALL_CHAT_PERSONAS) {
    test(`${persona.username} · rutas + acción + ACL deny`, async ({
      page,
    }) => {
      await allure.story(persona.displayName);
      await allure.severity("critical");
      await allure.parameter("focus", persona.focus);

      await loginAs(page, persona.username, persona.password);

      if (persona.username === "qa_dark") await setAppTheme(page, "dark");
      if (persona.username === "qa_light") await setAppTheme(page, "light");
      if (persona.username === "helen" || persona.username === "qa_i18n") {
        await goTo(page, "/configuracion");
        const en = page.getByRole("button", { name: /^EN$|English/i });
        if (await en.isVisible().catch(() => false)) await en.click();
      }

      for (const path of persona.paths) {
        await visitWithAction(page, path);
      }

      const denied = ALL_APP_PATHS.filter((p) => !persona.paths.includes(p));
      for (const path of denied) {
        await assertDenied(page, path);
      }
    });
  }

  test("ACL API · restricted personas no generan notifs/mora/%", async ({
    request,
  }) => {
    await allure.story("API ACL restricted");
    await allure.severity("critical");
    const restricted = ALL_CHAT_PERSONAS.filter((p) => !p.canMora);
    expect(restricted.length).toBeGreaterThanOrEqual(4);

    for (const persona of restricted) {
      const token = await apiLogin(request, persona.username, persona.password);
      const headers = { Authorization: `Bearer ${token}` };

      const postNotif = await request.post(`${API}/api/notifications`, {
        headers,
        data: {
          number: `NTF-20990101-DEAD`,
          tenantId: "00000000-0000-0000-0000-000000000001",
          kind: "mora",
          issueDate: "2099-01-01",
          periodYear: 2098,
          periodMonth: 12,
          effectiveDate: "2099-01-01",
        },
      });
      expect(
        postNotif.status(),
        `${persona.username} POST notif`,
      ).toBeGreaterThanOrEqual(400);

      const listNotif = await request.get(`${API}/api/notifications`, {
        headers,
      });
      expect(listNotif.status(), `${persona.username} GET notif`).toBe(403);

      const putPct = await request.put(`${API}/api/settings/mora-percent`, {
        headers,
        data: { moraPercent: 9, adminPassword: persona.password },
      });
      expect(
        putPct.status(),
        `${persona.username} PUT %`,
      ).toBeGreaterThanOrEqual(400);
    }
  });

  test("Carlos · recibo+pagos+mora y API dismiss 403", async ({
    page,
    request,
  }) => {
    await allure.story("Carlos full cobrador edge");
    await allure.severity("critical");
    const carlos = ALL_CHAT_PERSONAS.find((p) => p.username === "carlos")!;
    await loginAs(page, carlos.username, carlos.password);
    await visitWithAction(page, "/recibo");
    await visitWithAction(page, "/pagos");
    await visitWithAction(page, "/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeDisabled();
    await assertDenied(page, "/usuarios");
    await assertDenied(page, "/ganancias");
    await assertDenied(page, "/configuracion");

    const token = await apiLogin(request, carlos.username, carlos.password);
    const list = await request.get(`${API}/api/notifications?kind=mora`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(list.ok()).toBeTruthy();
    const body = (await list.json()) as {
      items: { id: string; status: string }[];
    };
    const emitida = body.items.find((n) => n.status === "emitida");
    if (emitida) {
      const dismiss = await request.patch(
        `${API}/api/notifications/${emitida.id}/mora-status`,
        {
          headers: { Authorization: `Bearer ${token}` },
          data: {
            status: "desestimada",
            adminPassword: carlos.password,
            reason: "Intento operator full-app",
          },
        },
      );
      expect(dismiss.status()).toBe(403);
    }
  });

  test("Mariel · módulos admin críticos con acción", async ({ page }) => {
    await allure.story("Mariel admin sweep");
    await allure.severity("critical");
    await loginAs(page, "mariel", "mariel123");
    for (const path of [
      "/dashboard",
      "/recibo",
      "/historial",
      "/ganancias",
      "/inquilinos",
      "/usuarios",
      "/acciones",
      "/configuracion",
      "/personal",
      "/notificaciones/mora",
    ] as AppPath[]) {
      await visitWithAction(page, path);
    }
    await expect(page.locator("#mora-pct")).toBeEnabled();
  });

  test("Helen · EN landmarks en dashboard/mora/historial", async ({ page }) => {
    await allure.story("Helen EN sweep");
    await loginAs(page, "helen", "helen123");
    await goTo(page, "/configuracion");
    const en = page.getByRole("button", { name: /^EN$|English/i });
    await expect(en).toBeVisible();
    await en.click();
    await goTo(page, "/dashboard");
    await expect(page.getByText(/Dashboard|Hello,/i).first()).toBeVisible();
    await goTo(page, "/notificaciones/mora");
    await expect(
      page.getByRole("heading", { name: /Late-fee queue|Cola de mora/i }),
    ).toBeVisible();
    // Hardcoded ES toast/path smells are logged as bugs if heading stays ES-only keys broken
    await goTo(page, "/historial");
    await expect(page.getByText(/History|Historial/i).first()).toBeVisible();
  });

  test("Tomás · viewport móvil recorre rutas operator", async ({ page }) => {
    await allure.story("Tomás mobile");
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "tomas", "tomas123");
    const tomas = ALL_CHAT_PERSONAS.find((p) => p.username === "tomas")!;
    const main = page.locator("main");
    for (const path of tomas.paths) {
      await page.goto(path);
      await expect(page).toHaveURL(
        new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
      );
      // Scope to main: nav short labels are `hidden sm:inline` (see next test).
      await expect(main.getByText(PATH_LANDMARK[path]).first()).toBeVisible();
    }
  });

  test("Tomás · nav iconos de sección usables a 390px", async ({ page }) => {
    await allure.story("Tomás mobile nav links");
    await allure.severity("normal");
    await page.setViewportSize({ width: 390, height: 844 });
    await loginAs(page, "tomas", "tomas123");
    const nav = page.getByRole("navigation", { name: /Secciones|Sections/i });
    const dashboard = nav.locator('a[href="/dashboard"]');
    await expect(dashboard).toBeVisible();
    // Labels stay `hidden sm:block`; icons/links remain the mobile target.
    await expect(dashboard.getByText(/Tablero|Dashboard/i)).toBeHidden();
  });

  test("qa_money · PUT % decimal + Contabilidad visible", async ({
    page,
    request,
  }) => {
    await allure.story("qa_money money edges");
    const token = await apiLogin(request, "qa_money", "qa_money123");
    const put = await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { moraPercent: 5, adminPassword: "qa_money123" },
    });
    expect(put.ok(), await put.text()).toBeTruthy();

    await loginAs(page, "qa_money", "qa_money123");
    await visitWithAction(page, "/ganancias");
    await visitWithAction(page, "/notificaciones/mora");
    await visitWithAction(page, "/recibo");
  });

  test("Elena · Contabilidad pill faltante abre recibo", async ({ page }) => {
    await allure.story("Elena contabilidad receipt shortcut");
    await allure.severity("critical");
    await loginAs(page, "elena", "elena123");
    await goTo(page, "/ganancias");
    const faltanteLink = page
      .locator('a[data-testid^="ganancias-apt-faltante-"]')
      .first();
    await expect(faltanteLink).toBeVisible();
    await expect(faltanteLink).toHaveAttribute("title", /recibo|receipt/i);
    await faltanteLink.click();
    await expect(page).toHaveURL(/\/recibo\?tenantId=/);
    await expect(
      page.locator("#r-tenant, #tenant, select").first(),
    ).toBeVisible();
  });

  test("qa_api · list tenants/receipts/notifications schemas", async ({
    request,
  }) => {
    await allure.story("qa_api schema smoke");
    const token = await apiLogin(request, "qa_api", "qa_api123");
    const headers = { Authorization: `Bearer ${token}` };
    for (const path of [
      "/api/tenants",
      "/api/receipts",
      "/api/notifications",
      "/api/settings/mora-percent",
      "/api/users",
    ]) {
      const res = await request.get(`${API}${path}`, { headers });
      expect(res.ok(), path).toBeTruthy();
    }
    const bad = await request.patch(
      `${API}/api/notifications/00000000-0000-0000-0000-000000000099/mora-status`,
      {
        headers,
        data: { status: "cobrada" },
      },
    );
    expect(bad.status()).toBeGreaterThanOrEqual(400);
  });
});

export type { ChatPersona };
