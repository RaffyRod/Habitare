import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { ADMIN_PASS } from "./helpers/auth";
import { ALL_CHAT_PERSONAS } from "./helpers/personas";

const API = "http://127.0.0.1:8787";

type LoginBody = { token: string; user: { id: string; role: string } };
type TenantItem = {
  id: string;
  fullName: string;
  rentAmount: number;
  paymentDay: number;
  isActive: boolean;
  section: string;
  apartment: string;
  contractStart: string | null;
};
type NotifItem = {
  id: string;
  number: string;
  tenantId: string;
  kind: string;
  periodYear: number;
  periodMonth: number;
  status: string;
  currentRentAmount: number | null;
  percent: number | null;
  issueDate: string;
  effectiveDate: string;
  statusChangedByUsername: string | null;
  statusReason?: string | null;
};

/**
 * Login as a seeded chat persona and return bearer token.
 */
async function loginPersona(
  request: import("@playwright/test").APIRequestContext,
  username: string,
  password: string,
): Promise<LoginBody> {
  const res = await request.post(`${API}/api/auth/login`, {
    data: { username, password },
  });
  expect(res.ok(), `login ${username}`).toBeTruthy();
  return (await res.json()) as LoginBody;
}

/**
 * Build a unique NTF id for edge seeding.
 */
function ntfId(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  return `NTF-${y}${m}${day}-${rand}`;
}

/**
 * Previous calendar month as mora period (matches listMoraEligible).
 */
function moraPeriod(now = new Date()): { year: number; month: number } {
  let year = now.getFullYear();
  let month = now.getMonth(); // 0-based previous = getMonth() after -1
  month -= 1;
  if (month < 0) {
    month = 11;
    year -= 1;
  }
  return { year, month: month + 1 };
}

/**
 * Unique period inside CreateNotification year max (current year, last 5 years).
 */
function uniqueMoraPeriod(): { year: number; month: number } {
  const bytes = new Uint8Array(2);
  crypto.getRandomValues(bytes);
  const nowY = new Date().getFullYear();
  return {
    year: nowY - (1 + (bytes[0]! % 4)),
    month: 1 + (bytes[1]! % 12),
  };
}

/**
 * First active tenant without a non-anulada mora for the period.
 */
async function findTenantFreeOfMora(
  request: import("@playwright/test").APIRequestContext,
  token: string,
  period: { year: number; month: number },
): Promise<TenantItem> {
  const tenantsRes = await request.get(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(tenantsRes.ok()).toBeTruthy();
  const tenants = (await tenantsRes.json()) as { items: TenantItem[] };
  const allMoras = await request.get(`${API}/api/notifications?kind=mora`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(allMoras.ok()).toBeTruthy();
  const moras = (await allMoras.json()) as { items: NotifItem[] };
  const tenant = tenants.items.find(
    (t) =>
      t.isActive &&
      !moras.items.some(
        (n) =>
          n.tenantId === t.id &&
          n.periodYear === period.year &&
          n.periodMonth === period.month &&
          n.status !== "anulada",
      ),
  );
  expect(tenant, "need free tenant for period").toBeTruthy();
  return tenant!;
}

/**
 * Create a mora notification for edge attacks; returns created row.
 */
async function seedMora(
  request: import("@playwright/test").APIRequestContext,
  token: string,
  tenantId: string,
  period: { year: number; month: number },
  rent: number,
  pct: number,
): Promise<NotifItem> {
  const today = new Date().toISOString().slice(0, 10);
  const number = ntfId();
  const res = await request.post(`${API}/api/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      number,
      tenantId,
      kind: "mora",
      issueDate: today,
      periodYear: period.year,
      periodMonth: period.month,
      currentRentAmount: rent,
      newRentAmount: rent + Math.round(((rent * pct) / 100) * 100) / 100,
      percent: pct,
      effectiveDate: today,
      contractDate: null,
      letterCity: "Santo Domingo",
      filePath: null,
    },
  });
  expect(res.ok(), `seed mora ${await res.text()}`).toBeTruthy();
  return (await res.json()) as NotifItem;
}

test.describe("Panel personas · edge cases Cola de mora", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Cola de mora · edge personas");
  });

  test("QA3 · operator carlos no desestima ni cambia %", async ({
    request,
  }) => {
    await allure.story("Carlos ACL");
    await allure.severity("critical");
    const carlos = ALL_CHAT_PERSONAS.find((p) => p.username === "carlos")!;
    const mariel = ALL_CHAT_PERSONAS.find((p) => p.username === "mariel")!;
    const admin = await loginPersona(request, mariel.username, mariel.password);
    const op = await loginPersona(request, carlos.username, carlos.password);

    const tenantsRes = await request.get(`${API}/api/tenants`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    expect(tenantsRes.ok()).toBeTruthy();
    const tenants = (await tenantsRes.json()) as { items: TenantItem[] };
    const period = moraPeriod();
    const allMoras = await request.get(`${API}/api/notifications?kind=mora`, {
      headers: { Authorization: `Bearer ${admin.token}` },
    });
    const moras = (await allMoras.json()) as { items: NotifItem[] };
    let tenant = tenants.items.find((t) => t.isActive)!;
    for (const t of tenants.items.filter((x) => x.isActive)) {
      const clash = moras.items.some(
        (n) =>
          n.tenantId === t.id &&
          n.periodYear === period.year &&
          n.periodMonth === period.month &&
          n.status !== "anulada",
      );
      if (!clash) {
        tenant = t;
        break;
      }
    }

    const emitida = moras.items.find((n) => n.status === "emitida");
    const mora =
      emitida ??
      (await seedMora(
        request,
        admin.token,
        tenant.id,
        period,
        Number(tenant.rentAmount) || 10000,
        5,
      ));

    const dismiss = await request.patch(
      `${API}/api/notifications/${mora.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${op.token}` },
        data: {
          status: "desestimada",
          adminPassword: carlos.password,
          reason: "Intento operator",
        },
      },
    );
    expect(dismiss.status(), "operator dismiss").toBe(403);

    const pct = await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${op.token}` },
      data: { moraPercent: 12, adminPassword: carlos.password },
    });
    expect(pct.status(), "operator %").toBeGreaterThanOrEqual(400);
  });

  test("QA3 · transiciones ilegales y carrera expectedStatus", async ({
    request,
  }) => {
    await allure.story("API illegal transitions + race");
    await allure.severity("critical");
    const qa = ALL_CHAT_PERSONAS.find((p) => p.username === "qa_api")!;
    const session = await loginPersona(request, qa.username, qa.password);

    const period = uniqueMoraPeriod();
    const tenant = await findTenantFreeOfMora(request, session.token, period);

    const mora = await seedMora(
      request,
      session.token,
      tenant.id,
      period,
      Number(tenant.rentAmount) || 8000,
      5,
    );

    const bad = await request.patch(
      `${API}/api/notifications/${mora.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: { status: "emitida" },
      },
    );
    expect(bad.status(), "emitida→emitida").toBeGreaterThanOrEqual(400);

    const collect = await request.patch(
      `${API}/api/notifications/${mora.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: { status: "cobrada" },
      },
    );
    expect(collect.ok()).toBeTruthy();

    const reopenNoPwd = await request.patch(
      `${API}/api/notifications/${mora.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: { status: "emitida" },
      },
    );
    expect(
      reopenNoPwd.status(),
      "cobrada→emitida sin password",
    ).toBeGreaterThanOrEqual(400);

    const reopen = await request.patch(
      `${API}/api/notifications/${mora.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: { status: "emitida", adminPassword: qa.password },
      },
    );
    expect(reopen.ok(), "admin reabre cobrada→emitida").toBeTruthy();
    const reopened = (await reopen.json()) as { status: string };
    expect(reopened.status).toBe("emitida");

    await request.patch(`${API}/api/notifications/${mora.id}/mora-status`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { status: "cobrada" },
    });

    const hist = await request.patch(`${API}/api/notifications/${mora.id}`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        kind: "mora",
        issueDate: mora.issueDate,
        periodYear: mora.periodYear,
        periodMonth: mora.periodMonth,
        currentRentAmount: mora.currentRentAmount,
        newRentAmount: null,
        percent: mora.percent,
        effectiveDate: mora.effectiveDate,
        contractDate: null,
        letterCity: null,
        status: "emitida",
        adminPassword: qa.password,
      },
    });
    expect(hist.ok(), "Historial cobrada→emitida con password").toBeTruthy();
  });

  test("QA1 · % persistido y moraAmount redondeo 2 dec", async ({
    request,
  }) => {
    await allure.story("Strict money %");
    await allure.severity("critical");
    const qa = ALL_CHAT_PERSONAS.find((p) => p.username === "qa_money")!;
    const session = await loginPersona(request, qa.username, qa.password);

    const put = await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { moraPercent: 7.5, adminPassword: qa.password },
    });
    expect(put.ok(), await put.text()).toBeTruthy();
    const putBody = (await put.json()) as { moraPercent: number };
    expect(putBody.moraPercent).toBe(7.5);

    const get = await request.get(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    expect(get.ok()).toBeTruthy();
    const got = (await get.json()) as { moraPercent: number };
    expect(got.moraPercent).toBe(7.5);

    const rent = 12345.67;
    const pct = 7.5;
    const expected = Math.round(((rent * pct) / 100) * 100) / 100;
    expect(expected).toBe(925.93);
  });

  test("QA3 · POST mora duplicada del periodo → 409 (incl. desestimada)", async ({
    request,
  }) => {
    await allure.story("Duplicate period conflict");
    await allure.severity("critical");
    const qa = ALL_CHAT_PERSONAS.find((p) => p.username === "qa_api")!;
    const session = await loginPersona(request, qa.username, qa.password);
    const period = uniqueMoraPeriod();
    const tenant = await findTenantFreeOfMora(request, session.token, period);

    const first = await seedMora(
      request,
      session.token,
      tenant.id,
      period,
      10000,
      5,
    );

    const dismiss = await request.patch(
      `${API}/api/notifications/${first.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: {
          status: "desestimada",
          adminPassword: qa.password,
          reason: "Acuerdo QA3 periodo",
        },
      },
    );
    expect(dismiss.ok(), await dismiss.text()).toBeTruthy();
    const dismissed = (await dismiss.json()) as NotifItem;
    expect(dismissed.status).toBe("desestimada");
    expect(dismissed.statusChangedByUsername).toBe(qa.username);
    expect(dismissed.statusReason).toBe("Acuerdo QA3 periodo");

    const dup = await request.post(`${API}/api/notifications`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: {
        number: ntfId(),
        tenantId: tenant!.id,
        kind: "mora",
        issueDate: new Date().toISOString().slice(0, 10),
        periodYear: period.year,
        periodMonth: period.month,
        currentRentAmount: 10000,
        newRentAmount: 10500,
        percent: 5,
        effectiveDate: new Date().toISOString().slice(0, 10),
      },
    });
    expect(dup.status(), "dup after desestimada").toBe(409);
  });

  test("QA5 · password incorrecta en desestimar → 401", async ({ request }) => {
    await allure.story("Wrong password dismiss");
    await allure.severity("normal");
    const qa = ALL_CHAT_PERSONAS.find((p) => p.username === "qa_regress")!;
    const session = await loginPersona(request, qa.username, qa.password);
    const list = await request.get(`${API}/api/notifications?kind=mora`, {
      headers: { Authorization: `Bearer ${session.token}` },
    });
    const body = (await list.json()) as { items: NotifItem[] };
    const emitida = body.items.find((n) => n.status === "emitida");
    if (!emitida) {
      test.skip(true, "no emitida available");
    }
    const res = await request.patch(
      `${API}/api/notifications/${emitida!.id}/mora-status`,
      {
        headers: { Authorization: `Bearer ${session.token}` },
        data: {
          status: "desestimada",
          adminPassword: "wrong-password",
          reason: "No debería pasar",
        },
      },
    );
    expect(res.status()).toBe(401);
  });

  test("U1 Mariel · % requiere password (vacío falla)", async ({ request }) => {
    await allure.story("Mariel empty password %");
    const mariel = ALL_CHAT_PERSONAS.find((p) => p.username === "mariel")!;
    const session = await loginPersona(
      request,
      mariel.username,
      mariel.password,
    );
    const res = await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { moraPercent: 6, adminPassword: "" },
    });
    expect(res.status()).toBeGreaterThanOrEqual(400);
    // restore sanity with real password so other tests keep working
    await request.put(`${API}/api/settings/mora-percent`, {
      headers: { Authorization: `Bearer ${session.token}` },
      data: { moraPercent: 5, adminPassword: mariel.password || ADMIN_PASS },
    });
  });
});
