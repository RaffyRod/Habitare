import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  ADMIN_PASS,
  ADMIN_USER,
  goTo,
  loginAs,
  loginAsAdmin,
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
  await goTo(page, "/notificaciones/mora");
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
      await expect(page.getByLabel(/Porcentaje|Percentage/i)).toBeEnabled();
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
      await expect(page.getByLabel(/Porcentaje|Percentage/i)).toBeDisabled();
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
    await page.goto("/notificaciones/mora");
    await expect(
      page.getByRole("button", { name: /Iniciar sesión|Sign in/i }),
    ).toBeVisible();
    await context.close();
  });

  test("positivo: admin desestima mora emitida con contraseña (Enter)", async ({
    page,
    request,
  }) => {
    await allure.story("UI dismiss emitida→desestimada");
    await allure.severity("critical");

    const API = "http://127.0.0.1:8787";
    const login = await request.post(`${API}/api/auth/login`, {
      data: { username: ADMIN_USER, password: ADMIN_PASS },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const auth = { Authorization: `Bearer ${token}` };

    const now = new Date();
    // Default billing is next_month → Mora UI opens on previous calendar month.
    let periodYear = now.getFullYear();
    let periodMonth = now.getMonth();
    if (periodMonth === 0) {
      periodMonth = 12;
      periodYear -= 1;
    }

    type NotifRow = {
      id: string;
      number: string;
      tenantId: string;
      periodYear: number;
      periodMonth: number;
      status: string;
    };

    async function listMoras(): Promise<NotifRow[]> {
      const res = await request.get(`${API}/api/notifications?kind=mora`, {
        headers: auth,
      });
      expect(res.ok()).toBeTruthy();
      const body = (await res.json()) as { items: NotifRow[] };
      return body.items.filter(
        (n) => n.periodYear === periodYear && n.periodMonth === periodMonth,
      );
    }

    let periodMoras = await listMoras();
    let target =
      periodMoras.find((n) => n.status === "emitida") ??
      periodMoras.find(
        (n) => n.status === "desestimada" || n.status === "cobrada",
      );

    if (target && target.status !== "emitida") {
      const reopen = await request.patch(
        `${API}/api/notifications/${target.id}/mora-status`,
        {
          headers: auth,
          data: { status: "emitida", adminPassword: ADMIN_PASS },
        },
      );
      expect(reopen.ok(), await reopen.text()).toBeTruthy();
      target = { ...target, status: "emitida" };
    }

    if (!target) {
      const tenantsRes = await request.get(`${API}/api/tenants`, {
        headers: auth,
      });
      expect(tenantsRes.ok()).toBeTruthy();
      const tenants = (await tenantsRes.json()) as {
        items: Array<{ id: string; isActive: boolean; rentAmount: number }>;
      };
      const tenant = tenants.items.find(
        (t) =>
          t.isActive &&
          !periodMoras.some(
            (n) => n.tenantId === t.id && n.status !== "anulada",
          ),
      );
      expect(tenant, "need a free tenant to seed mora").toBeTruthy();
      const rent = Number(tenant!.rentAmount) || 8000;
      const ymd = `${now.getFullYear()}${String(now.getMonth() + 1).padStart(2, "0")}${String(now.getDate()).padStart(2, "0")}`;
      const rand = Math.floor(Math.random() * 0xffff)
        .toString(16)
        .toUpperCase()
        .padStart(4, "0");
      const number = `NTF-${ymd}-${rand}`;
      const today = now.toISOString().slice(0, 10);
      const created = await request.post(`${API}/api/notifications`, {
        headers: auth,
        data: {
          number,
          tenantId: tenant!.id,
          kind: "mora",
          issueDate: today,
          periodYear,
          periodMonth,
          currentRentAmount: rent,
          newRentAmount: Math.round(rent * 1.05 * 100) / 100,
          percent: 5,
          effectiveDate: today,
          contractDate: null,
          letterCity: "Santo Domingo",
          filePath: null,
        },
      });
      expect(created.ok(), await created.text()).toBeTruthy();
      target = (await created.json()) as NotifRow;
    }

    const ntf = target.number;

    await loginAsAdmin(page);
    await openMora(page);

    const search = page.getByPlaceholder(/Buscar|Search/i);
    await search.fill(ntf);
    await expect(page.getByText(ntf)).toBeVisible();

    const row = page.getByRole("row").filter({ hasText: ntf });
    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page.getByRole("menuitem", { name: /Desestimar|Dismiss/i }).click();

    const reason = page.getByTestId("mora-auth-reason");
    await expect(reason).toBeVisible();
    await reason.fill("Acuerdo verbal e2e");
    const pwd = page.getByTestId("mora-auth-password");
    await expect(pwd).toBeVisible();
    await pwd.fill(ADMIN_PASS);
    await pwd.press("Enter");

    await expect(page.getByTestId("mora-auth-password")).toHaveCount(0);
    await expect(row.getByText(/Desestimada|Dismissed/i)).toBeVisible();
    await expect(row.getByText(/Acuerdo verbal e2e/i)).toBeVisible();

    const after = await listMoras();
    const dismissed = after.find((n) => n.id === target!.id);
    expect(dismissed?.status).toBe("desestimada");
    const detail = await request.get(`${API}/api/notifications/${target!.id}`, {
      headers: auth,
    });
    expect(detail.ok()).toBeTruthy();
    const body = (await detail.json()) as {
      status: string;
      statusReason: string | null;
    };
    expect(body.statusReason).toBe("Acuerdo verbal e2e");

    // Teardown: reopen so the period is not left stuck dismissed.
    const reopen = await request.patch(
      `${API}/api/notifications/${target!.id}/mora-status`,
      {
        headers: auth,
        data: { status: "emitida", adminPassword: ADMIN_PASS },
      },
    );
    expect(reopen.ok(), await reopen.text()).toBeTruthy();
  });
});
