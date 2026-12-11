import type { APIRequestContext } from "@playwright/test";
import { expect } from "@playwright/test";
import { ADMIN_PASS, ADMIN_USER } from "./auth";

const API = "http://127.0.0.1:8787";

type TenantRow = {
  id: string;
  fullName: string;
  isActive: boolean;
};

/**
 * True when the tenant was created by Playwright e2e runs.
 */
export function isE2eTenantName(fullName: string): boolean {
  return /^E2E\b/i.test(fullName.trim());
}

/**
 * Admin JWT for API cleanup/seeding.
 * Retries on 429 so dense persona matrices do not flake cleanup.
 */
export async function loginApi(request: APIRequestContext): Promise<string> {
  for (let i = 0; i < 8; i += 1) {
    const login = await request.post(`${API}/api/auth/login`, {
      data: { username: ADMIN_USER, password: ADMIN_PASS },
    });
    if (login.ok()) {
      const body = (await login.json()) as { token: string };
      return body.token;
    }
    if (login.status() === 429) {
      await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      continue;
    }
    expect(login.ok(), `admin login ${login.status()}`).toBeTruthy();
  }
  throw new Error("admin login rate-limited");
}

/**
 * Deactivates one tenant (requires admin password confirmation).
 */
export async function deactivateTenant(
  request: APIRequestContext,
  token: string,
  tenantId: string,
  inactiveFrom = new Date().toISOString().slice(0, 10),
): Promise<void> {
  const res = await request.post(`${API}/api/tenants/${tenantId}/deactivate`, {
    headers: { Authorization: `Bearer ${token}` },
    data: { inactiveFrom, adminPassword: ADMIN_PASS },
  });
  expect(res.ok()).toBeTruthy();
}

/**
 * Deactivates every active tenant whose name starts with "E2E ".
 * Call from afterEach/afterAll so e2e leftovers do not pollute the dashboard.
 */
export async function deactivateE2eTenants(
  request: APIRequestContext,
): Promise<number> {
  const token = await loginApi(request);
  const list = await request.get(`${API}/api/tenants`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  expect(list.ok()).toBeTruthy();
  const body = (await list.json()) as { items: TenantRow[] };
  const targets = body.items.filter(
    (t) => t.isActive && isE2eTenantName(t.fullName),
  );
  for (const tenant of targets) {
    await deactivateTenant(request, token, tenant.id);
  }
  return targets.length;
}
