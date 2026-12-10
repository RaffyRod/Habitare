import type { APIRequestContext } from "@playwright/test";
import { expect } from "@playwright/test";
import { ADMIN_PASS } from "./auth";
import { fetchGanancias, type GananciasReport } from "./ganancias";

const API = "http://127.0.0.1:8787";

export type ContadorAuth = {
  token: string;
  username: string;
  password: string;
};

/**
 * Logs in a contador (or admin) and returns JWT + credentials for void/confirm.
 */
export async function loginContadorApi(
  request: APIRequestContext,
  username: string,
  password: string,
): Promise<ContadorAuth> {
  const login = await request.post(`${API}/api/auth/login`, {
    data: { username, password },
  });
  expect(login.ok(), `login ${username}`).toBeTruthy();
  const { token } = (await login.json()) as { token: string };
  return { token, username, password };
}

/** Unique suffix for E2E Contabilidad edge fixtures. */
export function edgeStamp(): string {
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

export type EdgeTenantOpts = {
  rentAmount: number;
  paymentDay?: number;
  rentRecurrence?: "monthly" | "annual";
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  section?: string;
  apartmentPrefix?: string;
};

export type EdgeTenant = {
  id: string;
  section: string;
  apartment: string;
  fullName: string;
  rentAmount: number;
};

/**
 * Creates an active E2E tenant for Contabilidad edge assertions.
 */
export async function createEdgeTenant(
  request: APIRequestContext,
  token: string,
  opts: EdgeTenantOpts,
): Promise<EdgeTenant> {
  const stamp = edgeStamp();
  const section = opts.section ?? "C";
  const apartment = `${opts.apartmentPrefix ?? "X"}${stamp.slice(-5).toUpperCase()}`;
  const fullName = `E2E Cont Edge ${stamp}`;
  const body: Record<string, unknown> = {
    section,
    apartment,
    fullName,
    phone: null,
    rentAmount: opts.rentAmount,
    paymentDay: opts.paymentDay ?? 5,
    contractExpiresOn: null,
    rentRecurrence: opts.rentRecurrence ?? "monthly",
    // Default start early in the year so past edge months still expect rent.
    rentStartsOn:
      opts.rentStartsOn !== undefined
        ? opts.rentStartsOn
        : `${new Date().getFullYear()}-01-01`,
  };
  if (opts.rentRecurrence === "annual") {
    body.billingMonth = opts.billingMonth ?? 1;
  }
  const res = await request.post(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
    data: body,
  });
  expect(res.ok(), `create tenant ${await res.text()}`).toBeTruthy();
  const tenant = (await res.json()) as { id: string };
  return {
    id: tenant.id,
    section,
    apartment,
    fullName,
    rentAmount: opts.rentAmount,
  };
}

export type ReceiptSeed = {
  tenantId: string;
  type?: "alquiler" | "deposito" | "mantenimiento" | "servicios" | "otro";
  status?: "pagado" | "parcial" | "pendiente";
  amount: number;
  periodYear: number;
  periodMonth: number;
  issueDate?: string;
  details?: Record<string, unknown> | null;
};

/**
 * Creates a receipt; returns id + number.
 */
export async function createEdgeReceipt(
  request: APIRequestContext,
  token: string,
  seed: ReceiptSeed,
): Promise<{ id: string; number: string; status: string }> {
  const issueDate =
    seed.issueDate ??
    `${seed.periodYear}-${String(seed.periodMonth).padStart(2, "0")}-15`;
  const res = await request.post(`${API}/api/receipts`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      tenantId: seed.tenantId,
      type: seed.type ?? "alquiler",
      issueDate,
      periodYear: seed.periodYear,
      periodMonth: seed.periodMonth,
      amount: seed.amount,
      status: seed.status ?? "pagado",
      ...(seed.details !== undefined ? { details: seed.details } : {}),
    },
  });
  expect(res.ok(), `create receipt ${await res.text()}`).toBeTruthy();
  return (await res.json()) as { id: string; number: string; status: string };
}

/**
 * Voids a receipt (requires actor password).
 */
export async function voidEdgeReceipt(
  request: APIRequestContext,
  auth: ContadorAuth,
  receiptId: string,
  reason = "E2E contabilidad anular",
): Promise<void> {
  const res = await request.post(`${API}/api/receipts/${receiptId}/void`, {
    headers: { Authorization: `Bearer ${auth.token}` },
    data: { reason, adminPassword: auth.password },
  });
  expect(res.ok(), `void receipt ${await res.text()}`).toBeTruthy();
}

/**
 * PATCH receipt fields (status/type/amount/period) with password confirm.
 */
export async function patchEdgeReceipt(
  request: APIRequestContext,
  auth: ContadorAuth,
  receiptId: string,
  body: {
    type: string;
    issueDate: string;
    periodYear: number;
    periodMonth: number;
    amount: number;
    status: "pagado" | "parcial" | "pendiente";
  },
): Promise<void> {
  const res = await request.patch(`${API}/api/receipts/${receiptId}`, {
    headers: { Authorization: `Bearer ${auth.token}` },
    data: { ...body, adminPassword: auth.password },
  });
  expect(res.ok(), `patch receipt ${await res.text()}`).toBeTruthy();
}

/**
 * Seeds apartment or area maintenance in a period.
 */
export async function createEdgeMaintenance(
  request: APIRequestContext,
  token: string,
  input: {
    title: string;
    cost: number;
    scope: "apartment" | "area";
    section?: string;
    apartment?: string;
    areaName?: string;
    periodYear: number;
    periodMonth: number;
  },
): Promise<void> {
  const performedOn = `${input.periodYear}-${String(input.periodMonth).padStart(2, "0")}-12`;
  const data: Record<string, unknown> = {
    title: input.title,
    cost: input.cost,
    scope: input.scope,
    periodKind: "month",
    periodYear: input.periodYear,
    periodMonth: input.periodMonth,
    performedOn,
    status: "done",
  };
  if (input.scope === "apartment") {
    data.section = input.section;
    data.apartment = input.apartment;
  } else {
    data.areaName = input.areaName ?? `Lobby ${edgeStamp()}`;
  }
  const res = await request.post(`${API}/api/maintenance`, {
    headers: { Authorization: `Bearer ${token}` },
    data,
  });
  expect(res.ok(), `create maint ${await res.text()}`).toBeTruthy();
}

/**
 * Seeds a legal expense for a tenant.
 */
export async function createEdgeLegal(
  request: APIRequestContext,
  token: string,
  input: {
    tenantId: string;
    amount: number;
    periodYear: number;
    periodMonth: number;
    detail?: string;
  },
): Promise<void> {
  const expenseDate = `${input.periodYear}-${String(input.periodMonth).padStart(2, "0")}-10`;
  const res = await request.post(`${API}/api/legal-expenses`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      tenantId: input.tenantId,
      kind: "abogado",
      detail: input.detail ?? `E2E legal ${edgeStamp()}`,
      amount: input.amount,
      expenseDate,
      status: "pagado",
    },
  });
  expect(res.ok(), `create legal ${await res.text()}`).toBeTruthy();
}

/**
 * Seeds a mora notification (does not count as Contabilidad income).
 */
export async function createEdgeMora(
  request: APIRequestContext,
  token: string,
  input: {
    tenantId: string;
    rent: number;
    periodYear: number;
    periodMonth: number;
    percent?: number;
  },
): Promise<void> {
  const today = new Date().toISOString().slice(0, 10);
  const pct = input.percent ?? 5;
  const d = new Date();
  const ymd = `${d.getFullYear()}${String(d.getMonth() + 1).padStart(2, "0")}${String(d.getDate()).padStart(2, "0")}`;
  const rand = Math.floor(Math.random() * 0xffff)
    .toString(16)
    .toUpperCase()
    .padStart(4, "0");
  const number = `NTF-${ymd}-${rand}`;
  const res = await request.post(`${API}/api/notifications`, {
    headers: { Authorization: `Bearer ${token}` },
    data: {
      number,
      tenantId: input.tenantId,
      kind: "mora",
      issueDate: today,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      currentRentAmount: input.rent,
      newRentAmount:
        input.rent + Math.round(((input.rent * pct) / 100) * 100) / 100,
      percent: pct,
      effectiveDate: today,
      contractDate: null,
      letterCity: "Santo Domingo",
      filePath: null,
    },
  });
  expect(res.ok(), `create mora ${await res.text()}`).toBeTruthy();
}

/**
 * Deactivates a tenant (admin password; contadores are admin so their pass works).
 */
export async function deactivateEdgeTenant(
  request: APIRequestContext,
  auth: ContadorAuth,
  tenantId: string,
): Promise<void> {
  const inactiveFrom = new Date().toISOString().slice(0, 10);
  const res = await request.post(`${API}/api/tenants/${tenantId}/deactivate`, {
    headers: { Authorization: `Bearer ${auth.token}` },
    data: { inactiveFrom, adminPassword: auth.password },
  });
  expect(res.ok(), `deactivate ${await res.text()}`).toBeTruthy();
}

/**
 * Finds apartment row for a seeded tenant in a ganancias report.
 */
export function findAptRow(
  report: GananciasReport,
  section: string,
  apartment: string,
) {
  return report.apartments.find(
    (r) => r.section === section && r.apartment === apartment,
  );
}

/**
 * Snapshot structure income before/after helper.
 */
export async function gananciasMonth(
  request: APIRequestContext,
  token: string,
  year: number,
  month: number,
): Promise<GananciasReport> {
  return fetchGanancias(request, token, year, month);
}

export { ADMIN_PASS, API };
