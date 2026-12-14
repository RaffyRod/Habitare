import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";

const API = "http://127.0.0.1:8787";
const YEAR = 2026;
const MONTH = 11;

type TenantRow = {
  id: string;
  section: string;
  apartment: string;
  rentAmount: number;
  rentRecurrence?: string;
  billingMonth?: number | null;
  rentStartsOn?: string | null;
  isActive: boolean;
};

type ReceiptRow = {
  tenantId: string;
  type: string;
  status: string;
  amount: number;
  details?: Record<string, unknown> | null;
};

/**
 * Same occupancy gate as Dashboard Cobros (`isRentDueInMonth`).
 */
function isDueInMonth(t: TenantRow, month: number, year: number): boolean {
  if (t.rentStartsOn) {
    const m = /^(\d{4})-(\d{2})/.exec(t.rentStartsOn);
    if (m) {
      const sy = Number(m[1]);
      const sm = Number(m[2]);
      if (year < sy || (year === sy && month < sm)) return false;
    }
  }
  if (t.rentRecurrence === "annual") {
    const billing = Number(t.billingMonth);
    const bm =
      Number.isInteger(billing) && billing >= 1 && billing <= 12 ? billing : 1;
    return month === bm;
  }
  return true;
}

function collectedFromReceipt(r: ReceiptRow): number {
  if (r.type !== "alquiler") return 0;
  if (r.status === "pagado") return Number(r.amount) || 0;
  if (r.status !== "parcial") return 0;
  const details = r.details ?? {};
  const cobro =
    details.cobro && typeof details.cobro === "object"
      ? (details.cobro as Record<string, unknown>)
      : null;
  const partial = Number(cobro?.partialAmount ?? details.partialAmount ?? 0);
  if (!Number.isFinite(partial) || partial <= 0) return 0;
  return Math.min(partial, Math.max(0, Number(r.amount) || 0));
}

test.describe("Falta por cobrar ≡ Cobros del mes (contadores)", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Contabilidad · pending vs Cobros");
  });

  for (const run of [1, 2, 3] as const) {
    test(`contador #${run}: API rentPending matches unpaid Cobros sum (Nov 2026)`, async ({
      request,
    }) => {
      await allure.story(`Accountant parity run ${run}`);
      await allure.severity("blocker");

      const login = await request.post(`${API}/api/auth/login`, {
        data: { username: "admin", password: "admin123" },
      });
      expect(login.ok()).toBeTruthy();
      const { token } = (await login.json()) as { token: string };
      const headers = { Authorization: `Bearer ${token}` };

      const [tenantsRes, receiptsRes, gananciasRes] = await Promise.all([
        request.get(`${API}/api/tenants`, { headers }),
        request.get(
          `${API}/api/receipts?periodYear=${YEAR}&periodMonth=${MONTH}&type=alquiler`,
          { headers },
        ),
        request.get(`${API}/api/ganancias?year=${YEAR}&month=${MONTH}`, {
          headers,
        }),
      ]);
      expect(tenantsRes.ok()).toBeTruthy();
      expect(receiptsRes.ok()).toBeTruthy();
      expect(gananciasRes.ok()).toBeTruthy();

      const tenants = ((await tenantsRes.json()) as { items: TenantRow[] })
        .items;
      const receipts = ((await receiptsRes.json()) as { items: ReceiptRow[] })
        .items;
      const ganancias = (await gananciasRes.json()) as {
        rentPending: number;
        structure: { income: number };
        apartments: Array<{ faltante: number; isActive?: boolean }>;
      };

      const collectedByTenant = new Map<string, number>();
      for (const r of receipts) {
        const add = collectedFromReceipt(r);
        if (add <= 0) continue;
        collectedByTenant.set(
          r.tenantId,
          (collectedByTenant.get(r.tenantId) ?? 0) + add,
        );
      }

      let cobrosPendingSum = 0;
      let pendingCount = 0;
      for (const t of tenants) {
        if (!t.isActive) continue;
        if (!isDueInMonth(t, MONTH, YEAR)) continue;
        const collected = collectedByTenant.get(t.id) ?? 0;
        const expected = Number(t.rentAmount) || 0;
        const shortfall = Math.max(0, expected - collected);
        if (shortfall > 0) {
          cobrosPendingSum += shortfall;
          pendingCount += 1;
        }
      }

      const apiPending = Math.max(0, Number(ganancias.rentPending) || 0);
      const fromApts = ganancias.apartments
        .filter((a) => a.isActive !== false)
        .reduce((s, a) => s + Math.max(0, Number(a.faltante) || 0), 0);

      await allure.parameter("cobrosPendingSum", cobrosPendingSum.toFixed(2));
      await allure.parameter("apiRentPending", apiPending.toFixed(2));
      await allure.parameter("pendingTenants", String(pendingCount));
      await allure.parameter(
        "cobrado",
        Number(ganancias.structure.income).toFixed(2),
      );

      expect(apiPending).toBeCloseTo(fromApts, 2);
      expect(apiPending).toBeCloseTo(cobrosPendingSum, 2);
      if (pendingCount > 0) {
        expect(apiPending).toBeGreaterThan(0);
      }
    });
  }
});
