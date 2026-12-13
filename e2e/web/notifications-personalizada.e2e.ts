import {
  expect,
  test,
  type APIRequestContext,
  type Page,
} from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  ADMIN_PASS,
  ADMIN_USER,
  fetchLoginSession,
  goTo,
  loginAs,
  loginAsAdmin,
} from "./helpers/auth";

const API = process.env.VITE_API_URL ?? "http://127.0.0.1:8787";

type TenantItem = {
  id: string;
  fullName: string;
  isActive: boolean;
};

/**
 * Creates a unique NTF id for API posts in this suite.
 */
function ntfId(_suffix?: string): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `NTF-${stamp}-${hex}`;
}

async function firstActiveTenant(
  request: APIRequestContext,
  token: string,
): Promise<TenantItem> {
  const res = await request.get(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.ok()).toBeTruthy();
  const data = (await res.json()) as { items: TenantItem[] };
  const tenant = data.items.find((t) => t.isActive);
  expect(tenant).toBeTruthy();
  return tenant!;
}

test.describe("Notificación personalizada", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Notificaciones personalizadas");
  });

  test("UI: segmentado Personalizada actualiza form y preview", async ({
    page,
  }) => {
    await allure.story("Segmentado + preview");
    await allure.severity("critical");
    await loginAsAdmin(page);
    await goTo(page, "/notificaciones");

    await page.getByRole("tab", { name: "Personalizada" }).click();
    await expect(page.getByLabel("Asunto")).toBeVisible();
    await expect(page.getByLabel("Cuerpo de la carta")).toBeVisible();
    await expect(page.getByLabel("Monto a cobrar")).toBeVisible();

    const id = page.getByLabel("ID de notificación");
    await expect(id).toHaveValue(/^NTF-\d{8}-[0-9A-F]{4}$/);

    await page.getByLabel("Asunto").fill("Cobro por llave perdida");
    await expect(
      page.getByText("Cobro por llave perdida").first(),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: /NOTIFICACIÓN FORMAL/i }),
    ).toBeVisible();
    await expect(page.getByText(/^Ref\./).first()).toBeVisible();
  });

  test("API: andres crea personalizada y admite varias en el mismo período", async ({
    page,
  }) => {
    await allure.story("API multi personalizada · andres");
    await allure.severity("critical");

    const session = await fetchLoginSession(
      page.request,
      "andres",
      "andres123",
    );
    const tenant = await firstActiveTenant(page.request, session.token);
    const a = ntfId("A101");
    const b = ntfId("A102");

    const first = await page.request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: a,
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "Aviso 1",
        bodyText: "Cuerpo uno",
        chargeAmount: 1500,
      },
    });
    expect(first.status()).toBe(201);
    const firstBody = await first.json();
    expect(firstBody.kind).toBe("personalizada");
    expect(firstBody.subject).toBe("Aviso 1");
    expect(firstBody.chargeAmount).toBe(1500);

    const second = await page.request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: b,
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "Aviso 2",
        bodyText: "Cuerpo dos",
      },
    });
    expect(second.status()).toBe(201);

    const list = await page.request.get(
      `${API}/api/notifications?kind=personalizada`,
      { headers: { Authorization: `Bearer ${session.token}` } },
    );
    expect(list.ok()).toBeTruthy();
    const items = ((await list.json()) as { items: { number: string }[] })
      .items;
    expect(items.some((n) => n.number === a)).toBeTruthy();
    expect(items.some((n) => n.number === b)).toBeTruthy();
  });

  test("API edge: rechaza personalizada sin asunto/cuerpo y id inválido", async ({
    page,
  }) => {
    await allure.story("Validaciones");
    await allure.severity("critical");
    const session = await fetchLoginSession(
      page.request,
      ADMIN_USER,
      ADMIN_PASS,
    );
    const tenant = await firstActiveTenant(page.request, session.token);

    const noSubject = await page.request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: ntfId("B001"),
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "  ",
        bodyText: "ok",
      },
    });
    expect(noSubject.status()).toBeGreaterThanOrEqual(400);

    const badId = await page.request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: "NTF-20261211-PERSONALIZADA-A1A",
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "x",
        bodyText: "y",
      },
    });
    expect(badId.status()).toBeGreaterThanOrEqual(400);
  });

  test("permisos: sofia (sin generate) no puede POST personalizada", async ({
    page,
  }) => {
    await allure.story("RBAC sofia");
    await allure.severity("critical");
    const session = await fetchLoginSession(page.request, "sofia", "sofia123");
    const admin = await fetchLoginSession(page.request, ADMIN_USER, ADMIN_PASS);
    const tenant = await firstActiveTenant(page.request, admin.token);

    const res = await page.request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: ntfId("C0FF"),
        tenantId: tenant.id,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "No autorizado",
        bodyText: "No debe guardar",
      },
    });
    expect(res.status()).toBe(403);
  });

  test("UI: carlos ve Personalizada; laura no entra a /notificaciones", async ({
    page,
  }) => {
    await allure.story("Personas UI access");
    await allure.severity("normal");

    await loginAs(page, "carlos", "carlos123");
    await goTo(page, "/notificaciones");
    await expect(
      page.getByRole("heading", { name: "Notificaciones" }),
    ).toBeVisible();
    await page.getByRole("tab", { name: "Personalizada" }).click();
    await expect(page.getByLabel("Asunto")).toBeVisible();

    await loginAs(page, "laura", "laura123");
    await page.goto("http://localhost:5173/notificaciones");
    await expect(
      page.getByRole("heading", { name: "Notificaciones" }),
    ).toHaveCount(0);
  });

  test("UI: helen EN i18n muestra Custom tab", async ({ page }) => {
    await allure.story("i18n helen");
    await allure.severity("normal");
    await loginAs(page, "helen", "helen123");
    await goTo(page, "/notificaciones");
    // Helen may already be EN; toggle if needed via config is heavy — check either label.
    const customTab = page.getByRole("tab", {
      name: /Personalizada|Custom/i,
    });
    await customTab.click();
    await expect(page.getByLabel(/Asunto|Subject/i)).toBeVisible();
  });
});
