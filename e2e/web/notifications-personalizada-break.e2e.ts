import { expect, test, type APIRequestContext } from "@playwright/test";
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

type TenantItem = { id: string; fullName: string; isActive: boolean };

type Notif = {
  id: string;
  number: string;
  kind: string;
  subject: string | null;
  bodyText: string | null;
  chargeAmount: number | null;
  status: string;
};

function ntf(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `NTF-${stamp}-${hex}`;
}

async function tokenFor(
  request: APIRequestContext,
  user: string,
  pass: string,
): Promise<string> {
  const session = await fetchLoginSession(request, user, pass);
  return session.token;
}

async function tenantId(
  request: APIRequestContext,
  token: string,
): Promise<string> {
  const res = await request.get(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(res.ok()).toBeTruthy();
  const data = (await res.json()) as { items: TenantItem[] };
  const t = data.items.find((x) => x.isActive);
  expect(t).toBeTruthy();
  return t!.id;
}

async function postPersonalizada(
  request: APIRequestContext,
  token: string,
  body: Record<string, unknown>,
) {
  return request.post(`${API}/api/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });
}

test.describe("Break · personalizada hostile", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Break personalizada");
  });

  test("API · payloads hostiles: XSS, unicode, largo, Infinity, negativo, nulls", async ({
    request,
  }) => {
    await allure.story("Payload fuzz");
    await allure.severity("blocker");
    const token = await tokenFor(request, ADMIN_USER, ADMIN_PASS);
    const tid = await tenantId(request, token);

    const xss = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: `<img src=x onerror=alert(1)>`,
      bodyText: `<script>alert('xss')</script>\n**bold**`,
      chargeAmount: 1,
    });
    expect(xss.status(), "XSS payload should persist escaped later").toBe(201);
    const xssRow = (await xss.json()) as Notif;
    expect(xssRow.subject).toContain("<img");
    expect(xssRow.bodyText).toContain("<script>");

    const unicode = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "Cobro 🔑 — dañó puerta 中文",
      bodyText: "Línea 1\u0000\nLínea 2 con ñ y €",
      chargeAmount: 0,
    });
    expect(unicode.status()).toBe(201);

    const tooLongSubject = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "X".repeat(241),
      bodyText: "ok",
    });
    expect(tooLongSubject.status()).toBeGreaterThanOrEqual(400);

    const hugeBody = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "largo",
      bodyText: "B".repeat(20_001),
    });
    expect(hugeBody.status()).toBeGreaterThanOrEqual(400);

    const neg = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "neg",
      bodyText: "neg",
      chargeAmount: -1,
    });
    expect(neg.status()).toBeGreaterThanOrEqual(400);

    // JSON.stringify(Infinity) → null; send 1e309 so parsers yield Infinity.
    const inf = await request.post(`${API}/api/notifications`, {
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      data: `{"number":"${ntf()}","tenantId":"${tid}","kind":"personalizada","issueDate":"2026-12-11","effectiveDate":"2026-12-11","subject":"inf","bodyText":"inf","chargeAmount":1e309}`,
    });
    expect(inf.status()).toBeGreaterThanOrEqual(400);

    const missingFields = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
    });
    expect(missingFields.status()).toBeGreaterThanOrEqual(400);

    // Unique past period within schema max (current year) avoids 409 leftovers.
    const nowY = new Date().getFullYear();
    const bumpYear =
      nowY - (1 + (crypto.getRandomValues(new Uint8Array(1))[0]! % 4));
    const bumpMonth = 1 + (crypto.getRandomValues(new Uint8Array(1))[0]! % 12);
    const wrongKindPayload = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: tid,
      kind: "aumento",
      issueDate: `${bumpYear}-${String(bumpMonth).padStart(2, "0")}-15`,
      effectiveDate: `${bumpYear}-${String(bumpMonth).padStart(2, "0")}-28`,
      periodYear: bumpYear,
      periodMonth: bumpMonth,
      subject: "no debería guardarse",
      bodyText: "leak",
      chargeAmount: 99,
      currentRentAmount: 10000,
      newRentAmount: 11000,
      percent: 10,
    });
    expect(wrongKindPayload.status()).toBe(201);
    const leaked = (await wrongKindPayload.json()) as Notif;
    expect(leaked.subject, "aumento must not keep custom subject").toBeNull();
    expect(leaked.bodyText).toBeNull();
    expect(leaked.chargeAmount).toBeNull();
  });

  test("API · id duplicado, id malformado, tenant inexistente, race", async ({
    request,
  }) => {
    await allure.story("Identity / race");
    await allure.severity("blocker");
    const token = await tokenFor(request, "andres", "andres123");
    const tid = await tenantId(request, token);
    const id = ntf();

    const first = await postPersonalizada(request, token, {
      number: id,
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "uno",
      bodyText: "uno",
    });
    expect(first.status()).toBe(201);

    const dup = await postPersonalizada(request, token, {
      number: id,
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "dos",
      bodyText: "dos",
    });
    expect(dup.status()).toBe(409);

    const badIds = [
      "NTF-20261211-PERSONALIZADA",
      "NTF-20261211-GGGG",
      "ntf-20261211-1",
      "REC-20261211-AAAA",
      "",
    ];
    for (const number of badIds) {
      const res = await postPersonalizada(request, token, {
        number,
        tenantId: tid,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "x",
        bodyText: "y",
      });
      expect(res.status(), `bad id ${number}`).toBeGreaterThanOrEqual(400);
    }

    const ghostTenant = await postPersonalizada(request, token, {
      number: ntf(),
      tenantId: "00000000-0000-4000-8000-000000000099",
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "x",
      bodyText: "y",
    });
    expect(ghostTenant.status()).toBe(404);

    const ids = [ntf(), ntf(), ntf(), ntf(), ntf()];
    const raced = await Promise.all(
      ids.map((number) =>
        postPersonalizada(request, token, {
          number,
          tenantId: tid,
          kind: "personalizada",
          issueDate: "2026-12-11",
          effectiveDate: "2026-12-11",
          subject: `race ${number}`,
          bodyText: "parallel",
          chargeAmount: 10,
        }),
      ),
    );
    for (const res of raced) {
      expect(res.status(), "parallel creates").toBe(201);
    }
  });

  test("API · RBAC: rosa GET ok, PATCH admin-only; laura/diego/miguel límites", async ({
    request,
  }) => {
    await allure.story("RBAC matrix");
    await allure.severity("blocker");
    const admin = await tokenFor(request, ADMIN_USER, ADMIN_PASS);
    const tid = await tenantId(request, admin);

    const created = await postPersonalizada(request, admin, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "RBAC target",
      bodyText: "para editar",
      chargeAmount: 200,
    });
    expect(created.status()).toBe(201);
    const row = (await created.json()) as Notif;

    const rosa = await tokenFor(request, "rosa", "rosa123");
    const rosaList = await request.get(
      `${API}/api/notifications?kind=personalizada`,
      { headers: { Authorization: `Bearer ${rosa}` } },
    );
    expect(rosaList.ok(), "rosa can list").toBeTruthy();

    const rosaPost = await postPersonalizada(request, rosa, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "rosa sí (page implies generate)",
      bodyText: "pages.notifications ⇒ receipts.generate",
    });
    // Product rule: pages.notifications implies receipts.generate
    expect(rosaPost.status(), "rosa can create via page imply").toBe(201);

    const andres = await tokenFor(request, "andres", "andres123");
    const andresPatch = await request.patch(
      `${API}/api/notifications/${row.id}`,
      {
        headers: { Authorization: `Bearer ${andres}` },
        data: {
          kind: "personalizada",
          issueDate: "2026-12-11",
          periodYear: 2026,
          periodMonth: 12,
          currentRentAmount: null,
          newRentAmount: null,
          percent: null,
          effectiveDate: "2026-12-11",
          contractDate: null,
          letterCity: null,
          subject: "hack",
          bodyText: "hack",
          chargeAmount: 1,
          status: "emitida",
          adminPassword: "andres123",
        },
      },
    );
    expect(andresPatch.status(), "operator cannot PATCH").toBe(403);

    const diego = await tokenFor(request, "diego", "diego123");
    const diegoPost = await postPersonalizada(request, diego, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "diego",
      bodyText: "no",
    });
    expect(diegoPost.status()).toBe(403);

    const laura = await tokenFor(request, "laura", "laura123");
    const lauraList = await request.get(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${laura}` },
    });
    expect(lauraList.status()).toBe(403);
  });

  test("API · admin PATCH: no puede borrar asunto; kind stuck personalizada", async ({
    request,
  }) => {
    await allure.story("Update edge");
    await allure.severity("critical");
    const admin = await tokenFor(request, ADMIN_USER, ADMIN_PASS);
    const tid = await tenantId(request, admin);
    const created = await postPersonalizada(request, admin, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "original",
      bodyText: "cuerpo original",
      chargeAmount: 50,
    });
    const row = (await created.json()) as Notif;

    const clearSubject = await request.patch(
      `${API}/api/notifications/${row.id}`,
      {
        headers: { Authorization: `Bearer ${admin}` },
        data: {
          kind: "personalizada",
          issueDate: "2026-12-11",
          periodYear: 2026,
          periodMonth: 12,
          currentRentAmount: null,
          newRentAmount: null,
          percent: null,
          effectiveDate: "2026-12-11",
          contractDate: null,
          letterCity: "Santiago",
          subject: "   ",
          bodyText: "sigue",
          chargeAmount: 50,
          status: "emitida",
          adminPassword: ADMIN_PASS,
        },
      },
    );
    expect(clearSubject.status()).toBeGreaterThanOrEqual(400);

    const morphToAumento = await request.patch(
      `${API}/api/notifications/${row.id}`,
      {
        headers: { Authorization: `Bearer ${admin}` },
        data: {
          kind: "aumento",
          issueDate: "2026-12-11",
          periodYear: 2026,
          periodMonth: 12,
          currentRentAmount: 10000,
          newRentAmount: 11000,
          percent: 10,
          effectiveDate: "2027-01-01",
          contractDate: null,
          letterCity: null,
          subject: "original",
          bodyText: "cuerpo original",
          chargeAmount: 50,
          status: "emitida",
          adminPassword: ADMIN_PASS,
        },
      },
    );
    expect(morphToAumento.status()).toBe(200);
    const stillCustom = (await morphToAumento.json()) as Notif;
    expect(stillCustom.kind).toBe("personalizada");
    expect(stillCustom.subject).toBe("original");

    const morphToMora = await request.patch(
      `${API}/api/notifications/${row.id}`,
      {
        headers: { Authorization: `Bearer ${admin}` },
        data: {
          kind: "mora",
          issueDate: "2026-12-11",
          periodYear: 2026,
          periodMonth: 12,
          currentRentAmount: null,
          newRentAmount: null,
          percent: null,
          effectiveDate: "2026-12-11",
          contractDate: null,
          letterCity: null,
          subject: "original",
          bodyText: "cuerpo original",
          chargeAmount: 50,
          status: "emitida",
          adminPassword: ADMIN_PASS,
        },
      },
    );
    expect(morphToMora.status()).toBe(200);
    const notMora = (await morphToMora.json()) as Notif;
    expect(
      notMora.kind,
      "personalizada must not convert to mora (wipes letter)",
    ).toBe("personalizada");
    expect(notMora.subject).toBe("original");
    expect(notMora.bodyText).toBe("cuerpo original");
  });

  test("UI · print bloqueado sin asunto; preview no ejecuta XSS; path slug", async ({
    page,
  }) => {
    await allure.story("UI hostile");
    await allure.severity("blocker");
    await loginAsAdmin(page);
    await goTo(page, "/notificaciones");
    await page.getByRole("tab", { name: "Personalizada" }).click();

    await page.getByLabel("Asunto").fill("");
    await page.getByLabel("Cuerpo de la carta").fill("solo cuerpo");
    page.once("dialog", () => {
      throw new Error("no print dialog expected when validation fails");
    });
    await page.getByRole("button", { name: /Imprimir \(firmar/i }).click();
    await expect(
      page.getByText(/Asunto y cuerpo son obligatorios/i),
    ).toBeVisible();

    await page.getByLabel("Asunto").fill(`<img src=x onerror=alert('xss')>`);
    await page
      .getByLabel("Cuerpo de la carta")
      .fill(`<script>document.title='HACKED'</script>payload`);
    await expect(page.locator("article img[onerror]")).toHaveCount(0);
    await expect(page.locator("article script")).toHaveCount(0);
    await expect(page).toHaveTitle(/Habitare|Notificaciones/i);

    await page.getByLabel("Monto a cobrar").fill("-5");
    await page.getByRole("button", { name: /Imprimir \(firmar/i }).click();
    await expect(page.getByText(/Monto a cobrar inválido/i)).toBeVisible();

    await page.getByLabel("Monto a cobrar").fill("1234.5");
    await expect(page.getByText(/RD\$1,234\.50/)).toBeVisible();

    const path = page.locator("code").filter({ hasText: /Notificaciones\\/ });
    await expect(path.first()).toContainText("personalizada");
    await expect(path.first()).not.toContainText("PERSONALIZADA");
  });

  test("UI · carlos + andres + tomas móvil + helen EN no rompen segmentado", async ({
    page,
  }) => {
    await allure.story("Personas UI stress");
    await allure.severity("critical");

    for (const [user, pass] of [
      ["carlos", "carlos123"],
      ["andres", "andres123"],
    ] as const) {
      await loginAs(page, user, pass);
      await goTo(page, "/notificaciones");
      await page.getByRole("tab", { name: /Personalizada|Custom/i }).click();
      await expect(page.getByLabel(/Asunto|Subject/i)).toBeVisible();
      await page.getByRole("tab", { name: /Aumento|Increase/i }).click();
      await expect(page.getByLabel(/Asunto|Subject/i)).toHaveCount(0);
      await page.getByRole("tab", { name: /Desalojo|Eviction/i }).click();
      await expect(
        page.getByRole("heading", {
          name: /PETICIÓN DE DESALOJO|EVICTION/i,
        }),
      ).toBeVisible();
    }

    await loginAs(page, "tomas", "tomas123");
    await page.setViewportSize({ width: 390, height: 844 });
    await goTo(page, "/notificaciones");
    await page.getByRole("tab", { name: "Personalizada" }).click();
    await expect(page.getByLabel("Asunto")).toBeVisible();
    await expect(page.getByLabel("ID de notificación")).toHaveValue(
      /^NTF-\d{8}-[0-9A-F]{4}$/,
    );
  });

  test("Historial · rosa ve personalizada; filtro; admin edita", async ({
    page,
    request,
  }) => {
    await allure.story("Historial integration");
    await allure.severity("critical");
    const admin = await tokenFor(request, ADMIN_USER, ADMIN_PASS);
    const tid = await tenantId(request, admin);
    const marker = `BREAK-${Date.now()}`;
    const created = await postPersonalizada(request, admin, {
      number: ntf(),
      tenantId: tid,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: marker,
      bodyText: "historial check",
      chargeAmount: 777,
    });
    expect(created.status()).toBe(201);

    await loginAs(page, "rosa", "rosa123");
    await goTo(page, "/historial");
    await page.getByRole("tab", { name: /Notificaciones/i }).click();
    const typeFilter = page.getByTestId("historial-type-filter");
    await expect(typeFilter).toBeVisible();
    await typeFilter.click();
    await page.getByTestId("historial-type-filter-opt-personalizada").click();
    await expect(page.getByText(marker).first()).toBeVisible({
      timeout: 15_000,
    });
    await expect(page.getByText(/777/).first()).toBeVisible();
  });
});
