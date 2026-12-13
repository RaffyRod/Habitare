import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import {
  goTo,
  loginAs,
  loginAsAdmin,
  OPERATOR_PASS,
  OPERATOR_USER,
  QA_DARK_PASS,
  QA_DARK_USER,
  QA_LIGHT_PASS,
  QA_LIGHT_USER,
} from "./helpers/auth";
// OPERATOR_* used for view path coverage
import { deactivateE2eTenants, loginApi } from "./helpers/tenants";
import { expectReadableContrast, setAppTheme } from "./helpers/theme";

const API = "http://127.0.0.1:8787";

/** 1×1 PNG */
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/**
 * Creates an active E2E tenant via API and returns its id.
 */
async function createE2eTenant(
  request: import("@playwright/test").APIRequestContext,
  stamp: string,
): Promise<{ id: string; fullName: string }> {
  const token = await loginApi(request);
  const fullName = `E2E Exp ${stamp}`;
  const apt = `X${stamp.slice(-3)}`;
  const res = await request.post(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      section: "E",
      apartment: apt,
      fullName,
      rentAmount: 8000,
      paymentDay: 5,
      rentRecurrence: "monthly",
    },
  });
  expect(res.ok(), `create tenant ${res.status()}`).toBeTruthy();
  const body = (await res.json()) as { id: string };
  return { id: body.id, fullName };
}

test.describe("Expediente de inquilinos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await loginAsAdmin(page);
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: menú Expediente + subir documento", async ({
    page,
    request,
  }) => {
    await allure.story("Upload + list");
    await allure.severity("critical");
    const stamp = Date.now().toString().slice(-6);
    const tenant = await createE2eTenant(request, stamp);

    await goTo(page, "/inquilinos");
    // Default Vence≤30 hides tenants without contractExpiresOn.
    await page.getByRole("button", { name: /Vencimiento|Expiry/i }).click();
    await page.getByRole("option", { name: /Todas|All/i }).click();
    await page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar/i))
      .first()
      .fill(tenant.fullName);
    await expect(
      page.getByRole("cell", { name: tenant.fullName }),
    ).toBeVisible();

    await page
      .getByRole("row", { name: new RegExp(tenant.fullName) })
      .getByRole("button", { name: /Acciones|Actions/i })
      .click();
    await page.getByTestId("tenants-expediente").click();
    await expect(page).toHaveURL(
      new RegExp(`/inquilinos/${tenant.id}/expediente`),
    );
    await expect(page.getByTestId("expediente-page")).toBeVisible();
    await expect(page.getByTestId("expediente-tenant-banner")).toContainText(
      tenant.fullName,
    );

    await page.getByTestId("expediente-add").click();
    const dialog = page.getByRole("dialog");
    await dialog.locator("#exp-cat").selectOption("contrato");
    await dialog.getByTestId("expediente-title-input").fill("Contrato E2E");
    await dialog.getByTestId("expediente-file-input").setInputFiles({
      name: "contrato-e2e.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_PNG_B64, "base64"),
    });
    await dialog.getByTestId("expediente-save").click();
    await expect(page.getByText("Contrato E2E")).toBeVisible();

    await page.getByText("Contrato E2E").click();
    await expect(page.getByTestId("expediente-preview")).toBeVisible();
  });

  test("positivo: operador con pages.tenants abre expediente", async ({
    page,
    request,
  }) => {
    await allure.story("Operator view");
    await allure.severity("critical");
    const stamp = `op${Date.now().toString().slice(-5)}`;
    const tenant = await createE2eTenant(request, stamp);
    await loginAs(page, OPERATOR_USER, OPERATOR_PASS);
    await page.goto(`/inquilinos/${tenant.id}/expediente`);
    await expect(page.getByTestId("expediente-page")).toBeVisible();
    await expect(page.getByTestId("expediente-tenant-banner")).toBeVisible();
  });

  test("edge: filtro por categoría y vacío", async ({ page, request }) => {
    await allure.story("Category filter");
    await allure.severity("normal");
    const stamp = `f${Date.now().toString().slice(-5)}`;
    const tenant = await createE2eTenant(request, stamp);
    const token = await loginApi(request);
    await request.post(`${API}/api/tenants/${tenant.id}/documents`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        category: "carta_trabajo",
        title: "Carta E2E",
        filename: "carta.png",
        contentBase64: TINY_PNG_B64,
        mimeType: "image/png",
      },
    });
    await page.goto(`/inquilinos/${tenant.id}/expediente`);
    await expect(page.getByText("Carta E2E")).toBeVisible();
    await page.getByTestId("expediente-filter-contrato").click();
    await expect(page.getByTestId("expediente-empty")).toBeVisible();
    await page.getByTestId("expediente-filter-carta_trabajo").click();
    await expect(page.getByText("Carta E2E")).toBeVisible();
  });

  test("edge: elimina documento", async ({ page, request }) => {
    await allure.story("Delete doc");
    await allure.severity("critical");
    const stamp = `d${Date.now().toString().slice(-5)}`;
    const tenant = await createE2eTenant(request, stamp);
    const token = await loginApi(request);
    const created = await request.post(
      `${API}/api/tenants/${tenant.id}/documents`,
      {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          category: "otro",
          title: "Borrar E2E",
          filename: "borrar.png",
          contentBase64: TINY_PNG_B64,
          mimeType: "image/png",
        },
      },
    );
    expect(created.ok()).toBeTruthy();
    await page.goto(`/inquilinos/${tenant.id}/expediente`);
    await page.getByText("Borrar E2E").click();
    await page.getByTestId("expediente-delete").click();
    await page.getByTestId("expediente-delete-confirm").click();
    await expect(page.getByText("Borrar E2E")).toHaveCount(0);
  });
});

test.describe("Expediente contraste light/dark", () => {
  test("positivo: legible en light", async ({ page, request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Theme light");
    const stamp = `L${Date.now().toString().slice(-5)}`;
    const tenant = await createE2eTenant(request, stamp);
    await loginAs(page, QA_LIGHT_USER, QA_LIGHT_PASS);
    await setAppTheme(page, "light");
    await page.goto(`/inquilinos/${tenant.id}/expediente`);
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Expediente|Dossier/i }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByTestId("expediente-tenant-banner"),
      4.5,
    );
  });

  test("positivo: legible en dark", async ({ page, request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Theme dark");
    const stamp = `D${Date.now().toString().slice(-5)}`;
    const tenant = await createE2eTenant(request, stamp);
    await loginAs(page, QA_DARK_USER, QA_DARK_PASS);
    await setAppTheme(page, "dark");
    await page.goto(`/inquilinos/${tenant.id}/expediente`);
    await expectReadableContrast(
      page,
      page.getByRole("heading", { name: /Expediente|Dossier/i }),
      4.5,
    );
    await expectReadableContrast(
      page,
      page.getByTestId("expediente-tenant-banner"),
      4.5,
    );
  });
});
