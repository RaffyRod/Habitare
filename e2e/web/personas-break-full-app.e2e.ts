import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAs, OPERATOR_PASS, OPERATOR_USER } from "./helpers/auth";
import {
  attackPathAsUser,
  assertPathDenied,
  reloadAndAssertLandmark,
} from "./helpers/breakApp";
import { attackPersonalizadaApiAsPersona } from "./helpers/personaAttacks";
import {
  ALL_APP_PATHS,
  ALL_CHAT_PERSONAS,
  CHAT_CONTADOR_PERSONAS,
  CHAT_QA_PERSONAS,
  CHAT_USER_PERSONAS,
} from "./helpers/personas";
import { setAppTheme } from "./helpers/theme";

const API = "http://127.0.0.1:8787";

/**
 * API login for hostile probes.
 */
async function apiLogin(
  request: import("@playwright/test").APIRequestContext,
  username: string,
  password: string,
): Promise<string> {
  const res = await request.post(`${API}/api/auth/login`, {
    data: { username, password },
  });
  expect(res.ok(), `login ${username}`).toBeTruthy();
  const body = (await res.json()) as { token: string };
  return body.token;
}

test.describe("Break wave · cada usuario ataca sus módulos", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Break full-app por persona");
  });

  for (const persona of ALL_CHAT_PERSONAS) {
    test(`${persona.username} · rompe UI+API (${persona.focus})`, async ({
      page,
      request,
    }) => {
      test.setTimeout(300_000);
      await allure.story(persona.displayName);
      await allure.severity("blocker");
      await allure.parameter("focus", persona.focus);

      // 1) Hostile API probes first (ACL + personalizada edges, no 500s)
      await attackPersonalizadaApiAsPersona(request, persona);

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

      if (persona.username === "tomas") {
        await page.setViewportSize({ width: 390, height: 844 });
      }

      // 2) Hostile UI smash on every allowed screen (Notificaciones = personalizada)
      for (const path of persona.paths) {
        await attackPathAsUser(page, path);
      }

      const last = persona.paths[persona.paths.length - 1]!;
      await reloadAndAssertLandmark(page, last);

      const denied = ALL_APP_PATHS.filter((p) => !persona.paths.includes(p));
      for (const path of denied) {
        await assertPathDenied(page, path);
      }
    });
  }
});

test.describe("Break wave · ataques focalizados (dueña / cobrador / contadores / API)", () => {
  test("Mariel · admin: Contabilidad + mora + recibo + usuarios + F5 deep links", async ({
    page,
  }) => {
    await allure.story("Mariel smash admin");
    await allure.severity("blocker");
    await loginAs(page, "mariel", "mariel123");

    for (const path of [
      "/dashboard",
      "/inquilinos",
      "/recibo",
      "/notificaciones/mora",
      "/historial",
      "/pagos",
      "/ganancias",
      "/mantenimientos",
      "/personal",
      "/usuarios",
      "/configuracion",
      "/acciones",
    ] as const) {
      await attackPathAsUser(page, path);
    }

    await page.goto("/ganancias");
    await expect(page.getByTestId("ganancias-faltante")).toBeVisible();
    await page.goto("/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeEnabled();
    await page.reload();
    await expect(page.locator("#mora-pct")).toBeEnabled();
  });

  test("Carlos · cobrador: rutas propias + ACL duro fuera", async ({
    page,
    request,
  }) => {
    await allure.story("Carlos smash cobrador");
    await allure.severity("critical");
    await loginAs(page, "carlos", "carlos123");
    for (const path of [
      "/dashboard",
      "/recibo",
      "/pagos",
      "/notificaciones",
      "/notificaciones/mora",
      "/perfil",
    ] as const) {
      await attackPathAsUser(page, path);
    }
    await goTo(page, "/notificaciones/mora");
    await expect(page.locator("#mora-pct")).toBeDisabled();
    for (const path of [
      "/ganancias",
      "/usuarios",
      "/configuracion",
      "/personal",
      "/acciones",
    ] as const) {
      await assertPathDenied(page, path);
    }

    const token = await apiLogin(request, "carlos", "carlos123");
    const g = await request.get(`${API}/api/ganancias?year=2026&month=1`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(g.status()).toBe(403);
    const put = await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { moraPercent: 99, adminPassword: "carlos123" },
    });
    expect(put.status()).toBeGreaterThanOrEqual(400);
  });

  test("Sofía / Diego / Laura / Patricia · operadores limitados no escapan ACL", async ({
    page,
  }) => {
    await allure.story("Operadores limitados ACL");
    await allure.severity("critical");
    const restricted = CHAT_USER_PERSONAS.filter((p) =>
      ["sofia", "diego", "laura", "patricia"].includes(p.username),
    );
    for (const persona of restricted) {
      await loginAs(page, persona.username, persona.password);
      for (const path of persona.paths) {
        await attackPathAsUser(page, path);
      }
      await assertPathDenied(page, "/ganancias");
      await assertPathDenied(page, "/usuarios");
      await assertPathDenied(page, "/configuracion");
    }
  });

  test("Elena + contadores · Contabilidad sobrevive tabs/filtro/F5", async ({
    page,
  }) => {
    await allure.story("Contabilidad smash");
    await allure.severity("blocker");
    const attackers = [
      { username: "elena", password: "elena123" },
      ...CHAT_CONTADOR_PERSONAS.map((p) => ({
        username: p.username,
        password: p.password,
      })),
    ];
    for (const user of attackers) {
      await loginAs(page, user.username, user.password);
      await attackPathAsUser(page, "/ganancias");
      await attackPathAsUser(page, "/dashboard");
      await attackPathAsUser(page, "/personal");
    }
  });

  test("qa_api · schemas / UUID basura / 401-403", async ({ request }) => {
    await allure.story("qa_api smash");
    await allure.severity("blocker");

    const anon = await request.get(`${API}/api/tenants`);
    expect(anon.status()).toBe(401);

    const op = await apiLogin(request, OPERATOR_USER, OPERATOR_PASS);
    const opG = await request.get(`${API}/api/ganancias?year=2026&month=1`, {
      headers: { Authorization: `Bearer ${op}` },
    });
    expect(opG.status()).toBe(403);

    const token = await apiLogin(request, "qa_api", "qa_api123");
    const headers = { Authorization: `Bearer ${token}` };
    const junkId = "not-a-uuid";
    for (const path of [
      `/api/tenants/${junkId}`,
      `/api/receipts/${junkId}`,
      `/api/notifications/${junkId}`,
      `/api/units/${junkId}`,
      `/api/employees/${junkId}`,
    ]) {
      const res = await request.get(`${API}${path}`, { headers });
      expect(res.status(), path).toBeGreaterThanOrEqual(400);
      expect(res.status(), path).toBeLessThan(500);
    }

    const emptyPatch = await request.patch(
      `${API}/api/units/00000000-0000-0000-0000-000000000001`,
      { headers, data: {} },
    );
    expect(emptyPatch.status()).toBeGreaterThanOrEqual(400);
    expect(emptyPatch.status()).toBeLessThan(500);

    const badTenant = await request.post(`${API}/api/tenants`, {
      headers,
      data: {
        section: "A",
        apartment: "Z99",
        fullName: "E2E Bad Dates",
        rentAmount: 1000,
        paymentDay: 5,
        rentStartsOn: "2030-01-01",
        contractExpiresOn: "2020-01-01",
      },
    });
    expect(badTenant.status()).toBe(400);
  });

  test("Helen + qa_i18n · EN landmarks tras smash Config", async ({ page }) => {
    await allure.story("i18n smash");
    for (const user of [
      { username: "helen", password: "helen123" },
      { username: "qa_i18n", password: "qa_i18n123" },
    ]) {
      await loginAs(page, user.username, user.password);
      await goTo(page, "/configuracion");
      await page.getByRole("button", { name: /^EN$|English/i }).click();
      await attackPathAsUser(page, "/dashboard");
      await attackPathAsUser(page, "/notificaciones/mora");
      await attackPathAsUser(page, "/historial");
      await attackPathAsUser(page, "/ganancias");
      await expect(
        page.getByRole("heading", { name: /Accounting|Contabilidad/i }),
      ).toBeVisible();
    }
  });

  test("qa_light / qa_dark · theme + Contabilidad visible", async ({
    page,
  }) => {
    await allure.story("Visual smash");
    for (const theme of [
      { user: "qa_light", pass: "qa_light123", mode: "light" as const },
      { user: "qa_dark", pass: "qa_dark123", mode: "dark" as const },
    ]) {
      await loginAs(page, theme.user, theme.pass);
      await setAppTheme(page, theme.mode);
      await attackPathAsUser(page, "/ganancias");
      await attackPathAsUser(page, "/notificaciones/mora");
      await attackPathAsUser(page, "/dashboard");
    }
  });

  test("QAs admin · cada uno ataca focus money/billing/regress", async ({
    page,
    request,
  }) => {
    await allure.story("QA panel smash");
    const qas = CHAT_QA_PERSONAS.filter((p) =>
      ["qa_money", "qa_billing", "qa_regress"].includes(p.username),
    );
    for (const persona of qas) {
      await loginAs(page, persona.username, persona.password);
      await attackPathAsUser(page, "/ganancias");
      await attackPathAsUser(page, "/pagos");
      await attackPathAsUser(page, "/recibo");
      await attackPathAsUser(page, "/notificaciones/mora");
    }

    const token = await apiLogin(request, "qa_billing", "qa_billing123");
    const future = await request.get(`${API}/api/ganancias?year=2031&month=3`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    expect(future.ok()).toBeTruthy();
    const body = (await future.json()) as {
      structure: { income: number; egresos: number; salaries: number };
    };
    expect(body.structure.income).toBe(0);
    expect(body.structure.egresos).toBe(0);
    expect(body.structure.salaries).toBe(0);
  });
});
