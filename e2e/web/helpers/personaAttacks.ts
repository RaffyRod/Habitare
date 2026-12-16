import { expect, type APIRequestContext, type Page } from "@playwright/test";
import type { ChatPersona } from "./personas";

const API = process.env.VITE_API_URL ?? "http://127.0.0.1:8787";

/**
 * Unique NTF id for hostile API probes.
 */
export function hostileNtfId(): string {
  const d = new Date();
  const stamp = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0"))
    .join("")
    .toUpperCase();
  return `NTF-${stamp}-${hex}`;
}

async function apiLogin(
  request: APIRequestContext,
  username: string,
  password: string,
): Promise<{ token: string; status: number }> {
  const res = await request.post(`${API}/api/auth/login`, {
    data: { username, password },
  });
  if (!res.ok()) return { token: "", status: res.status() };
  const body = (await res.json()) as { token: string };
  return { token: body.token, status: res.status() };
}

async function firstTenantId(
  request: APIRequestContext,
  token: string,
): Promise<string | null> {
  const res = await request.get(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok()) return null;
  const data = (await res.json()) as {
    items: { id: string; isActive: boolean }[];
  };
  return data.items.find((t) => t.isActive)?.id ?? null;
}

/**
 * API attack matrix tailored to what this persona should/shouldn't do.
 * Always asserts: no 500s on malformed input; ACL matches path access.
 */
export async function attackPersonalizadaApiAsPersona(
  request: APIRequestContext,
  persona: ChatPersona,
): Promise<void> {
  const { token, status: loginStatus } = await apiLogin(
    request,
    persona.username,
    persona.password,
  );
  expect(loginStatus, `${persona.username} login`).toBe(200);
  expect(token).toBeTruthy();

  const headers = { Authorization: `Bearer ${token}` };
  const canNotifUi = persona.paths.includes("/notificaciones");
  const canHistory = persona.paths.includes("/historial");

  const list = await request.get(
    `${API}/api/notifications?kind=personalizada`,
    {
      headers,
    },
  );
  if (canNotifUi || canHistory) {
    expect(list.status(), `${persona.username} list personalizada`).toBe(200);
  } else {
    expect(list.status(), `${persona.username} denied list`).toBe(403);
  }

  const badId = await request.post(`${API}/api/notifications`, {
    headers,
    data: {
      number: "NTF-BAD-PERSONALIZADA",
      tenantId: "00000000-0000-4000-8000-000000000001",
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "x",
      bodyText: "y",
    },
  });
  expect(badId.status(), `${persona.username} bad id`).toBeGreaterThanOrEqual(
    400,
  );
  expect(badId.status(), `${persona.username} bad id no 500`).toBeLessThan(500);

  const junkGet = await request.get(`${API}/api/notifications/not-a-uuid`, {
    headers,
  });
  expect(junkGet.status()).toBeGreaterThanOrEqual(400);
  expect(junkGet.status()).toBeLessThan(500);

  if (!canNotifUi) {
    const deniedCreate = await request.post(`${API}/api/notifications`, {
      headers,
      data: {
        number: hostileNtfId(),
        tenantId: "00000000-0000-4000-8000-000000000001",
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: "denied",
        bodyText: "denied",
      },
    });
    expect(
      deniedCreate.status(),
      `${persona.username} must not create`,
    ).toBeGreaterThanOrEqual(403);
    return;
  }

  const tenantId = await firstTenantId(request, token);
  expect(tenantId, `${persona.username} needs a tenant`).toBeTruthy();

  const missing = await request.post(`${API}/api/notifications`, {
    headers,
    data: {
      number: hostileNtfId(),
      tenantId,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
    },
  });
  expect(missing.status()).toBeGreaterThanOrEqual(400);
  expect(missing.status()).toBeLessThan(500);

  let nul = await request.post(`${API}/api/notifications`, {
    headers,
    data: {
      number: hostileNtfId(),
      tenantId,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: `NUL\u0000-${persona.username}`,
      bodyText: `body\u0000-${persona.username}`,
      chargeAmount: 1,
    },
  });
  // Rare id collision against polluted local DB — one retry with a fresh number.
  if (nul.status() === 409) {
    nul = await request.post(`${API}/api/notifications`, {
      headers,
      data: {
        number: hostileNtfId(),
        tenantId,
        kind: "personalizada",
        issueDate: "2026-12-11",
        effectiveDate: "2026-12-11",
        subject: `NUL\u0000-${persona.username}`,
        bodyText: `body\u0000-${persona.username}`,
        chargeAmount: 1,
      },
    });
  }
  expect(nul.status(), `${persona.username} NUL must not 500`).toBe(201);
  const nulRow = (await nul.json()) as { subject: string; bodyText: string };
  expect(nulRow.subject).not.toContain("\u0000");
  expect(nulRow.bodyText).not.toContain("\u0000");

  const neg = await request.post(`${API}/api/notifications`, {
    headers,
    data: {
      number: hostileNtfId(),
      tenantId,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: "neg",
      bodyText: "neg",
      chargeAmount: -9,
    },
  });
  expect(neg.status()).toBeGreaterThanOrEqual(400);
  expect(neg.status()).toBeLessThan(500);

  const inf = await request.post(`${API}/api/notifications`, {
    headers: { ...headers, "Content-Type": "application/json" },
    data: `{"number":"${hostileNtfId()}","tenantId":"${tenantId}","kind":"personalizada","issueDate":"2026-12-11","effectiveDate":"2026-12-11","subject":"inf","bodyText":"inf","chargeAmount":1e309}`,
  });
  expect(inf.status()).toBeGreaterThanOrEqual(400);
  expect(inf.status()).toBeLessThan(500);

  const ok = await request.post(`${API}/api/notifications`, {
    headers,
    data: {
      number: hostileNtfId(),
      tenantId,
      kind: "personalizada",
      issueDate: "2026-12-11",
      effectiveDate: "2026-12-11",
      subject: `<img src=x onerror=alert(1)> ${persona.username}`,
      bodyText: `<script>alert('x')</script> probe ${persona.username}`,
      chargeAmount: 12.5,
    },
  });
  expect(ok.status(), `${persona.username} XSS payload create`).toBe(201);

  const patchAsOp = await request.patch(
    `${API}/api/notifications/00000000-0000-4000-8000-000000000099`,
    {
      headers,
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
        subject: "x",
        bodyText: "y",
        chargeAmount: 1,
        status: "emitida",
        adminPassword: persona.password,
      },
    },
  );
  // Operators: 403. Admins: 404 (missing row) or 401 bad password — never 500.
  expect(patchAsOp.status()).toBeGreaterThanOrEqual(400);
  expect(patchAsOp.status()).toBeLessThan(500);
}

/**
 * UI hostile probe on Notificaciones · Personalizada (segmentado).
 */
export async function attackPersonalizadaUi(page: Page): Promise<void> {
  const personalizada = page.getByRole("tab", {
    name: /Personalizada|Custom/i,
  });
  await expect(personalizada).toBeVisible();
  await personalizada.click();

  const id = page.getByLabel(/ID de notificación|Notification ID/i);
  await expect(id).toHaveAttribute("readonly", "");
  await expect(id).toHaveValue(/^NTF-\d{8}-[0-9A-F]{4}$/i);

  await page.getByLabel(/Asunto|Subject/i).fill("");
  await page.getByLabel(/Cuerpo|Letter body|Body/i).fill("solo cuerpo");
  await page
    .getByRole("button", { name: /Imprimir \(firmar|Print \(sign/i })
    .click();
  await expect(
    page.getByText(
      /Asunto y cuerpo son obligatorios|Subject and body are required/i,
    ),
  ).toBeVisible();

  await page.getByLabel(/Asunto|Subject/i).fill(`<img src=x onerror=alert(1)>`);
  await page
    .getByLabel(/Cuerpo|Letter body|Body/i)
    .fill(`<script>document.title='HACK'</script>edge`);
  await expect(page.locator("article script")).toHaveCount(0);
  await expect(page.locator("article img[onerror]")).toHaveCount(0);

  await page.getByLabel(/Monto a cobrar|Amount to charge/i).fill("-3");
  await page
    .getByRole("button", { name: /Imprimir \(firmar|Print \(sign/i })
    .click();
  await expect(
    page.getByText(/Monto a cobrar inválido|Invalid charge amount/i),
  ).toBeVisible();

  await page.getByLabel(/Monto a cobrar|Amount to charge/i).fill("99.5");
  await expect(page.getByText(/RD\$99\.50|99\.50/).first()).toBeVisible();

  const pathCode = page
    .locator("code")
    .filter({ hasText: /Notificaciones|Notifications/i });
  if (
    await pathCode
      .first()
      .isVisible()
      .catch(() => false)
  ) {
    await expect(pathCode.first()).toContainText(/personalizada/i);
    await expect(pathCode.first()).not.toContainText("PERSONALIZADA");
  }

  // Flip segments — form must swap without crash.
  await page.getByRole("tab", { name: /Aumento|Increase/i }).click();
  await expect(page.getByLabel(/Asunto|Subject/i)).toHaveCount(0);
  await page.getByRole("tab", { name: /Desalojo|Eviction/i }).click();
  await expect(
    page.getByRole("heading", {
      name: /NOTIFICACIÓN FORMAL.*DESALOJO|FORMAL.*(EVICTION|DESALOJO)/i,
    }),
  ).toBeVisible();
  await personalizada.click();
  await expect(page.getByLabel(/Asunto|Subject/i)).toBeVisible();
}
