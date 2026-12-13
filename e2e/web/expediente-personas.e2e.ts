import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { loginAs, QA_SUBADMIN_PASS, QA_SUBADMIN_USER } from "./helpers/auth";
import { deactivateE2eTenants, loginApi } from "./helpers/tenants";

const API = "http://127.0.0.1:8787";
const TINY_PNG_B64 =
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

/**
 * Seeds a tenant for persona attack matrix.
 */
async function seedTenant(
  request: import("@playwright/test").APIRequestContext,
  stamp: string,
) {
  const token = await loginApi(request);
  const fullName = `E2E Pers Exp ${stamp}`;
  const res = await request.post(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      section: "E",
      apartment: `P${stamp.slice(-3)}`,
      fullName,
      rentAmount: 7000,
      paymentDay: 10,
      rentRecurrence: "monthly",
    },
  });
  expect(res.ok()).toBeTruthy();
  const body = (await res.json()) as { id: string };
  return { id: body.id, fullName, token };
}

test.describe("Expediente personas / edges", () => {
  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("ataque: sin token → 401", async ({ request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Unauthenticated");
    const stamp = Date.now().toString().slice(-6);
    const { id } = await seedTenant(request, stamp);
    const res = await request.post(`${API}/api/tenants/${id}/documents`, {
      data: {
        category: "otro",
        title: "Hack",
        filename: "x.png",
        contentBase64: TINY_PNG_B64,
        mimeType: "image/png",
      },
    });
    expect(res.status()).toBe(401);
  });

  test("ataque: mime no permitido", async ({ request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Bad mime");
    const stamp = `m${Date.now().toString().slice(-5)}`;
    const { id, token } = await seedTenant(request, stamp);
    const res = await request.post(`${API}/api/tenants/${id}/documents`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        category: "otro",
        title: "Exe",
        filename: "malware.exe",
        contentBase64: Buffer.from("MZ").toString("base64"),
        mimeType: "application/x-msdownload",
      },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
  });

  test("ataque: path traversal en filename no escapa root", async ({
    request,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Traversal filename");
    const stamp = `t${Date.now().toString().slice(-5)}`;
    const { id, token } = await seedTenant(request, stamp);
    const res = await request.post(`${API}/api/tenants/${id}/documents`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        category: "contrato",
        title: "Traversal",
        filename: "../../evil.png",
        contentBase64: TINY_PNG_B64,
        mimeType: "image/png",
      },
    });
    expect(res.ok()).toBeTruthy();
    const doc = (await res.json()) as { id: string };
    const content = await request.get(
      `${API}/api/tenants/${id}/documents/${doc.id}/content`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    expect(content.ok()).toBeTruthy();
  });

  test("edge: content de otro tenantId → 404", async ({ request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Cross-tenant content");
    const a = await seedTenant(request, `a${Date.now().toString().slice(-4)}`);
    const b = await seedTenant(request, `b${Date.now().toString().slice(-4)}`);
    const ok = await request.post(`${API}/api/tenants/${a.id}/documents`, {
      headers: { Authorization: `Bearer ${a.token}` },
      data: {
        category: "identificacion",
        title: "Privado",
        filename: "id.png",
        contentBase64: TINY_PNG_B64,
        mimeType: "image/png",
      },
    });
    expect(ok.ok()).toBeTruthy();
    const doc = (await ok.json()) as { id: string };
    const cross = await request.get(
      `${API}/api/tenants/${b.id}/documents/${doc.id}/content`,
      { headers: { Authorization: `Bearer ${a.token}` } },
    );
    expect(cross.status()).toBe(404);
  });

  test("persona: subadmin puede subir y listar", async ({ page, request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Subadmin upload");
    const stamp = `s${Date.now().toString().slice(-5)}`;
    const { id } = await seedTenant(request, stamp);
    await loginAs(page, QA_SUBADMIN_USER, QA_SUBADMIN_PASS);
    await page.goto(`/inquilinos/${id}/expediente`);
    await expect(page.getByTestId("expediente-add")).toBeVisible();
    await page.getByTestId("expediente-add").click();
    const dialog = page.getByRole("dialog");
    await dialog.getByTestId("expediente-title-input").fill("Subadmin doc");
    await dialog.getByTestId("expediente-file-input").setInputFiles({
      name: "sub.png",
      mimeType: "image/png",
      buffer: Buffer.from(TINY_PNG_B64, "base64"),
    });
    await dialog.getByTestId("expediente-save").click();
    await expect(page.getByText("Subadmin doc")).toBeVisible();
  });

  test("edge: título vacío rechazado", async ({ request }) => {
    await allure.epic("Habitare");
    await allure.feature("Expediente");
    await allure.story("Validation");
    const stamp = `v${Date.now().toString().slice(-5)}`;
    const { id, token } = await seedTenant(request, stamp);
    const emptyTitle = await request.post(
      `${API}/api/tenants/${id}/documents`,
      {
        headers: { Authorization: `Bearer ${token}` },
        data: {
          category: "otro",
          title: "   ",
          filename: "x.png",
          contentBase64: TINY_PNG_B64,
          mimeType: "image/png",
        },
      },
    );
    expect(emptyTitle.status()).toBeGreaterThanOrEqual(400);
  });
});
