import { describe, expect, it } from "vitest";
import { listMoraEligible } from "./moraEligibility";

describe("listMoraEligible", () => {
  it("includes unpaid tenants 5+ days past payment day", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [],
      moraPercent: 5,
      todayIso: "2026-12-11",
      minDaysLate: 5,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.daysLate).toBeGreaterThanOrEqual(5);
    expect(rows[0]?.moraAmount).toBe(500);
  });

  it("skips tenants with paid rent for the period", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [
        {
          tenantId: "t1",
          periodYear: 2026,
          periodMonth: 11,
          status: "pagado",
          type: "alquiler",
        },
      ],
      notifications: [],
      moraPercent: 5,
      todayIso: "2026-12-11",
    });
    expect(rows).toHaveLength(0);
  });

  it("marks desestimada as existing so Generar stays blocked", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [
        {
          id: "n-des",
          tenantId: "t1",
          kind: "mora",
          periodYear: 2026,
          periodMonth: 11,
          status: "desestimada",
        },
      ],
      moraPercent: 5,
      todayIso: "2026-12-11",
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.existingNotificationId).toBe("n-des");
    expect(rows[0]?.existingStatus).toBe("desestimada");
  });

  it("marks cobrada as existing so Generar stays blocked", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [
        {
          id: "n-cob",
          tenantId: "t1",
          kind: "mora",
          periodYear: 2026,
          periodMonth: 11,
          status: "cobrada",
        },
      ],
      moraPercent: 5,
      todayIso: "2026-12-11",
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.existingStatus).toBe("cobrada");
  });

  it("rounds moraAmount to 2 decimals (centavos)", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 12345.67,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [],
      moraPercent: 7.5,
      todayIso: "2026-12-11",
    });
    expect(rows[0]?.moraAmount).toBe(925.93);
  });

  it("excludes tenants less than 5 days late", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [],
      moraPercent: 5,
      // Nov rent due Dec 5 → on Dec 8 only 3 days late
      todayIso: "2026-12-08",
    });
    expect(rows).toHaveLength(0);
  });

  it("skips inactive tenants", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: false,
        },
      ],
      receipts: [],
      notifications: [],
      moraPercent: 5,
      todayIso: "2026-12-11",
    });
    expect(rows).toHaveLength(0);
  });

  it("same_month uses current calendar month and due in that month", () => {
    const rows = listMoraEligible({
      tenants: [
        {
          id: "t1",
          fullName: "Frank",
          section: "A",
          apartment: "1A",
          rentAmount: 10000,
          paymentDay: 5,
          isActive: true,
        },
      ],
      receipts: [],
      notifications: [],
      moraPercent: 5,
      todayIso: "2026-12-11",
      billingMode: "same_month",
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.periodYear).toBe(2026);
    expect(rows[0]?.periodMonth).toBe(12);
    expect(rows[0]?.dueIso).toBe("2026-12-05");
    expect(rows[0]?.daysLate).toBe(6);
  });
});
