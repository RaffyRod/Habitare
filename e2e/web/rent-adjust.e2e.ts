import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  ADMIN_PASS,
  ADMIN_USER,
  OPERATOR_PASS,
  OPERATOR_USER,
  QA_OPERATOR_PASS,
  QA_OPERATOR_USER,
  QA_SUBADMIN_PASS,
  QA_SUBADMIN_USER,
  SUBADMIN_PASS,
  SUBADMIN_USER,
  SUPERADMIN_PASS,
  SUPERADMIN_USER,
  goTo,
  loginAs,
  loginAsAdmin,
} from "./helpers/auth";
import { deactivateE2eTenants, loginApi } from "./helpers/tenants";
import { ALL_CHAT_PERSONAS } from "./helpers/personas";

const API = "http://127.0.0.1:8787";

/** Operators / non-privileged seed users (cannot adjust rent). */
const NON_PRIVILEGED = new Set([
  "carlos",
  "sofia",
  "diego",
  "laura",
  "andres",
  "patricia",
  "rosa",
  "tomas",
  OPERATOR_USER,
  SUBADMIN_USER,
  QA_OPERATOR_USER,
  QA_SUBADMIN_USER,
]);

type TenantCreated = {
  id: string;
  fullName: string;
  rentAmount: number;
  rentStartsOn: string | null;
};

/**
 * Creates an active E2E tenant ready for rent adjustment.
 */
async function createAdjustTenant(
  request: import("@playwright/test").APIRequestContext,
  stamp: string,
): Promise<TenantCreated> {
  const token = await loginApi(request);
  const apt = `R${stamp.slice(-3)}`;
  const res = await request.post(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      section: "E",
      apartment: apt,
      fullName: `E2E Adjust ${stamp}`,
      phone: null,
      rentAmount: 10_000,
      paymentDay: 5,
      rentRecurrence: "monthly",
      billingMonth: null,
      rentStartsOn: "2025-11-01",
      contractExpiresOn: null,
    },
  });
  expect(res.ok(), await res.text()).toBeTruthy();
  return (await res.json()) as TenantCreated;
}

/**
 * Login with brief backoff on rate-limit (many personas in one test).
 */
async function loginToken(
  request: import("@playwright/test").APIRequestContext,
  username: string,
  password: string,
): Promise<string> {
  for (let i = 0; i < 8; i += 1) {
    const login = await request.post(`${API}/api/auth/login`, {
      data: { username, password },
    });
    if (login.ok()) {
      const body = (await login.json()) as { token: string };
      return body.token;
    }
    if (login.status() === 429) {
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      continue;
    }
    expect(login.ok(), `login ${username}: ${login.status()}`).toBeTruthy();
  }
  throw new Error(`login rate-limited for ${username}`);
}

/**
 * POST adjust-rent with the given actor session.
 */
async function postAdjust(
  request: import("@playwright/test").APIRequestContext,
  opts: {
    username: string;
    password: string;
    tenantId: string;
    newRentAmount: number;
    effectiveDate: string;
    adminPassword?: string;
  },
) {
  const token = await loginToken(request, opts.username, opts.password);
  return request.post(`${API}/api/tenants/${opts.tenantId}/adjust-rent`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      newRentAmount: opts.newRentAmount,
      effectiveDate: opts.effectiveDate,
      adminPassword: opts.adminPassword ?? opts.password,
    },
  });
}

test.describe("Ajuste de alquiler", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Ajuste de alquiler");
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: admin ajusta por UI con contraseña e impacto", async ({
    page,
  }) => {
    await allure.story("UI admin happy path");
    await allure.severity("critical");
    const stamp = Date.now().toString().slice(-6);
    await loginAsAdmin(page);
    await goTo(page, "/inquilinos");

    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const create = page.getByRole("dialog");
    await create.getByLabel("Sección").selectOption("E");
    await create.getByLabel("Apartamento").fill(`U${stamp.slice(-3)}`);
    await create.getByLabel("Nombre completo").fill(`E2E AdjustUI ${stamp}`);
    await create.getByLabel(/Monto alquiler/i).fill("10000");
    await create.getByLabel(/Día de pago/i).fill("5");
    await create.getByLabel(/Inicio de alquiler/i).fill("2025-11-01");
    await create.getByRole("button", { name: /Guardar inquilino/i }).click();

    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Inquilino|nombre/i));
    await search.first().fill(`E2E AdjustUI ${stamp}`);
    await expect(
      page.getByRole("cell", { name: `E2E AdjustUI ${stamp}` }),
    ).toBeVisible();

    const row = page.getByRole("row").filter({
      hasText: `E2E AdjustUI ${stamp}`,
    });
    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page.getByTestId("tenants-adjust-rent").click();

    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: /Ajustar alquiler|Adjust rent/i }),
    ).toBeVisible();
    await expect(dialog.getByText(/Impacto|Accounting impact/i)).toBeVisible();
    await dialog.getByLabel(/Nuevo monto|New amount/i).fill("10500");
    await dialog
      .getByLabel(/Fecha de efectividad|Effective date/i)
      .fill("2027-01-01");
    await dialog.getByTestId("tenants-adjust-password").fill(ADMIN_PASS);
    await dialog.getByTestId("tenants-adjust-save").click();

    await expect(
      page.getByText(/ajustado desde|adjusted from/i).first(),
    ).toBeVisible();
    await search.first().fill(`E2E AdjustUI ${stamp}`);
    await expect(
      page.getByRole("row").filter({ hasText: `E2E AdjustUI ${stamp}` }),
    ).toBeVisible();
    await expect(
      page
        .getByRole("row")
        .filter({ hasText: `E2E AdjustUI ${stamp}` })
        .getByText(/10[,.\s]?500/),
    ).toBeVisible();
  });

  test("negativo: operator no ve Ajustar alquiler en Acciones", async ({
    page,
  }) => {
    await allure.story("UI operator ACL");
    await allure.severity("critical");
    await loginAs(page, OPERATOR_USER, OPERATOR_PASS);
    await goTo(page, "/inquilinos");

    const row = page
      .getByRole("row")
      .filter({ has: page.getByRole("cell") })
      .nth(1);
    const actions = row.getByRole("button", { name: /Acciones|Actions/i });
    if (await actions.isVisible().catch(() => false)) {
      await actions.click();
      await expect(page.getByTestId("tenants-adjust-rent")).toHaveCount(0);
    } else {
      await expect(page.getByTestId("tenants-adjust-rent")).toHaveCount(0);
    }
  });

  test("negativo: editar bloquea monto (solo vía ajuste)", async ({ page }) => {
    await allure.story("Edit locks rent");
    await allure.severity("normal");
    const stamp = Date.now().toString().slice(-6);
    await loginAsAdmin(page);
    await goTo(page, "/inquilinos");

    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const create = page.getByRole("dialog");
    await create.getByLabel("Sección").selectOption("E");
    await create.getByLabel("Apartamento").fill(`L${stamp.slice(-3)}`);
    await create.getByLabel("Nombre completo").fill(`E2E LockRent ${stamp}`);
    await create.getByLabel(/Monto alquiler/i).fill("9000");
    await create.getByLabel(/Día de pago/i).fill("5");
    await create.getByRole("button", { name: /Guardar inquilino/i }).click();

    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Inquilino|nombre/i));
    await search.first().fill(`E2E LockRent ${stamp}`);
    const row = page.getByRole("row").filter({
      hasText: `E2E LockRent ${stamp}`,
    });
    await row.getByRole("button", { name: /Acciones|Actions/i }).click();
    await page.getByRole("menuitem", { name: /Editar|Edit/i }).click();

    const edit = page.getByRole("dialog");
    await expect(
      edit.getByText(/Acciones → Ajustar|Actions → Adjust/i).first(),
    ).toBeVisible();
    await expect(edit.locator("#t-rent")).toHaveCount(0);
    await expect(edit.getByText(/^RD\$/)).toBeVisible();
  });

  for (const actor of [
    { user: ADMIN_USER, pass: ADMIN_PASS, label: "admin" },
    { user: SUPERADMIN_USER, pass: SUPERADMIN_PASS, label: "superadmin" },
  ] as const) {
    test(`positivo API: ${actor.label} ajusta con contraseña`, async ({
      request,
    }) => {
      await allure.story(`API privileged ${actor.label}`);
      await allure.severity("critical");
      const stamp = `${Date.now().toString().slice(-5)}${actor.label.slice(0, 2)}`;
      const tenant = await createAdjustTenant(request, stamp);
      const res = await postAdjust(request, {
        username: actor.user,
        password: actor.pass,
        tenantId: tenant.id,
        newRentAmount: 10_750,
        effectiveDate: "2027-02-01",
      });
      expect(res.ok(), await res.text()).toBeTruthy();
      const body = (await res.json()) as {
        rentAmount: number;
        rentStartsOn: string | null;
        newAmount: number;
        effectiveDate: string;
      };
      expect(body.rentAmount).toBe(10_750);
      expect(body.newAmount).toBe(10_750);
      expect(body.effectiveDate).toBe("2027-02-01");
      expect(body.rentStartsOn).toBe("2025-11-01");
    });
  }

  for (const actor of [
    { user: OPERATOR_USER, pass: OPERATOR_PASS, label: "operator" },
    { user: SUBADMIN_USER, pass: SUBADMIN_PASS, label: "subadmin" },
    { user: QA_OPERATOR_USER, pass: QA_OPERATOR_PASS, label: "qa_operator" },
    { user: QA_SUBADMIN_USER, pass: QA_SUBADMIN_PASS, label: "qa_subadmin" },
  ] as const) {
    test(`negativo API: ${actor.label} recibe 403`, async ({ request }) => {
      await allure.story(`API deny ${actor.label}`);
      await allure.severity("critical");
      const stamp = `${Date.now().toString().slice(-5)}${actor.label.slice(0, 2)}`;
      const tenant = await createAdjustTenant(request, stamp);
      const res = await postAdjust(request, {
        username: actor.user,
        password: actor.pass,
        tenantId: tenant.id,
        newRentAmount: 11_000,
        effectiveDate: "2027-03-01",
      });
      expect(res.status(), await res.text()).toBe(403);
    });
  }

  test("positivo API: segundo ajuste debe ir después de la tarifa programada", async ({
    request,
  }) => {
    await allure.story("Sequential effective dates");
    await allure.severity("critical");
    const tenant = await createAdjustTenant(
      request,
      `seq${Date.now().toString().slice(-5)}`,
    );
    const first = await postAdjust(request, {
      username: ADMIN_USER,
      password: ADMIN_PASS,
      tenantId: tenant.id,
      newRentAmount: 10_500,
      effectiveDate: "2027-06-01",
    });
    expect(first.ok(), await first.text()).toBeTruthy();
    const firstBody = (await first.json()) as {
      latestRentEffectiveFrom: string;
    };
    expect(firstBody.latestRentEffectiveFrom).toBe("2027-06-01");

    const tooEarly = await postAdjust(request, {
      username: ADMIN_USER,
      password: ADMIN_PASS,
      tenantId: tenant.id,
      newRentAmount: 11_000,
      effectiveDate: "2027-02-14",
    });
    expect(tooEarly.status(), await tooEarly.text()).toBe(400);

    const list = await request.get(`${API}/api/tenants`, {
      headers: {
        Authorization: `Bearer ${await loginApi(request)}`,
      },
    });
    expect(list.ok()).toBeTruthy();
    const { items } = (await list.json()) as {
      items: Array<{ id: string; latestRentEffectiveFrom?: string }>;
    };
    const row = items.find((t) => t.id === tenant.id);
    expect(row?.latestRentEffectiveFrom).toBe("2027-06-01");

    const second = await postAdjust(request, {
      username: ADMIN_USER,
      password: ADMIN_PASS,
      tenantId: tenant.id,
      newRentAmount: 11_000,
      effectiveDate: "2027-07-01",
    });
    expect(second.ok(), await second.text()).toBeTruthy();
  });

  test("negativo API: admin con contraseña incorrecta → 401", async ({
    request,
  }) => {
    await allure.story("Wrong password");
    await allure.severity("critical");
    const tenant = await createAdjustTenant(
      request,
      `pwd${Date.now().toString().slice(-5)}`,
    );
    const res = await postAdjust(request, {
      username: ADMIN_USER,
      password: ADMIN_PASS,
      tenantId: tenant.id,
      newRentAmount: 11_000,
      effectiveDate: "2027-04-01",
      adminPassword: "wrong-password",
    });
    expect(res.status()).toBe(401);
  });

  test("negativo API: fecha ≤ inicio actual → 400", async ({ request }) => {
    await allure.story("Effective date validation");
    await allure.severity("normal");
    const tenant = await createAdjustTenant(
      request,
      `dt${Date.now().toString().slice(-5)}`,
    );
    const res = await postAdjust(request, {
      username: ADMIN_USER,
      password: ADMIN_PASS,
      tenantId: tenant.id,
      newRentAmount: 11_000,
      effectiveDate: "2025-11-01",
    });
    expect(res.status()).toBe(400);
  });

  test("negativo API: PATCH rentAmount rechazado (bypass cerrado)", async ({
    request,
  }) => {
    await allure.story("PATCH bypass closed");
    await allure.severity("critical");
    const tenant = await createAdjustTenant(
      request,
      `pt${Date.now().toString().slice(-5)}`,
    );
    const token = await loginApi(request);
    const res = await request.patch(`${API}/api/tenants/${tenant.id}`, {
      headers: { Authorization: `Bearer ${token}` },
      data: { rentAmount: 99_999 },
    });
    expect(res.status(), await res.text()).toBe(400);
  });

  test("ACL API · todos los personas del panel contra adjust-rent", async ({
    request,
  }) => {
    await allure.story("All personas ACL matrix");
    await allure.severity("critical");
    const tenant = await createAdjustTenant(
      request,
      `all${Date.now().toString().slice(-5)}`,
    );

    const systemActors = [
      { username: ADMIN_USER, password: ADMIN_PASS },
      { username: SUPERADMIN_USER, password: SUPERADMIN_PASS },
      { username: SUBADMIN_USER, password: SUBADMIN_PASS },
      { username: OPERATOR_USER, password: OPERATOR_PASS },
      { username: QA_OPERATOR_USER, password: QA_OPERATOR_PASS },
      { username: QA_SUBADMIN_USER, password: QA_SUBADMIN_PASS },
    ];

    const seen = new Set<string>();
    const actors = [
      ...systemActors,
      ...ALL_CHAT_PERSONAS.map((p) => ({
        username: p.username,
        password: p.password,
      })),
    ].filter((a) => {
      if (seen.has(a.username)) return false;
      seen.add(a.username);
      return true;
    });

    expect(actors.length).toBeGreaterThanOrEqual(20);

    /** Next free effective date (must rise after each successful adjust). */
    let nextEffective = new Date(Date.UTC(2027, 0, 2));
    const iso = (d: Date) => d.toISOString().slice(0, 10);
    let bump = 0;

    for (const actor of actors) {
      const privileged = !NON_PRIVILEGED.has(actor.username);
      const effectiveDate = iso(nextEffective);
      bump += 1;

      const res = await postAdjust(request, {
        username: actor.username,
        password: actor.password,
        tenantId: tenant.id,
        newRentAmount: 10_000 + bump,
        effectiveDate,
      });

      if (privileged) {
        expect(
          res.status(),
          `${actor.username} should adjust (${res.status()}) ${await res.text()}`,
        ).toBe(200);
        nextEffective = new Date(
          Date.UTC(
            nextEffective.getUTCFullYear(),
            nextEffective.getUTCMonth(),
            nextEffective.getUTCDate() + 1,
          ),
        );
      } else {
        expect(res.status(), `${actor.username} should be forbidden`).toBe(403);
      }
    }
  });
});
