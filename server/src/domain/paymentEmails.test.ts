import { describe, expect, it } from "vitest";
import type { Tenant } from "./tenant.js";
import {
  dueIsoForRentPeriod,
  formatPaymentEmail,
  listPaymentEmailCandidates,
} from "./paymentEmails.js";

const baseTenant: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Ana Pérez",
  phone: null,
  email: "ana@example.com",
  rentAmount: 10_000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: "2026-01-01",
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date("2026-01-01T12:00:00.000Z"),
  updatedAt: new Date("2026-01-01T12:00:00.000Z"),
};

describe("paymentEmails", () => {
  it("computes next_month due date", () => {
    expect(dueIsoForRentPeriod(2026, 11, 5)).toBe("2026-12-05");
    expect(dueIsoForRentPeriod(2026, 12, 5)).toBe("2027-01-05");
  });

  it("lists reminder 5 days before due", () => {
    // Nov period due Dec 5 → reminder on Nov 30 (Oct already paid → no mora)
    const now = new Date(2026, 10, 30, 10, 0, 0);
    const rows = listPaymentEmailCandidates({
      tenants: [baseTenant],
      receipts: [
        {
          tenantId: "t1",
          periodYear: 2026,
          periodMonth: 10,
          type: "alquiler",
          status: "pagado",
        },
      ],
      moraPercent: 5,
      now,
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]?.kind).toBe("reminder_due");
    expect(rows[0]?.periodMonth).toBe(11);
    expect(rows[0]?.dueIso).toBe("2026-12-05");
  });

  it("lists mora notice at 5+ days late", () => {
    const now = new Date(2026, 11, 10, 10, 0, 0);
    const rows = listPaymentEmailCandidates({
      tenants: [baseTenant],
      receipts: [],
      moraPercent: 5,
      now,
    });
    expect(rows.some((r) => r.kind === "mora_notice")).toBe(true);
    const mora = rows.find((r) => r.kind === "mora_notice");
    expect(mora?.daysOffset).toBe(5);
    expect(mora?.moraAmount).toBe(500);
  });

  it("skips paid tenants and missing emails", () => {
    const now = new Date(2026, 10, 30, 10, 0, 0);
    const rows = listPaymentEmailCandidates({
      tenants: [
        baseTenant,
        { ...baseTenant, id: "t2", email: null, apartment: "2A" },
        {
          ...baseTenant,
          id: "t3",
          apartment: "3A",
          email: "paid@example.com",
        },
      ],
      receipts: [
        {
          tenantId: "t1",
          periodYear: 2026,
          periodMonth: 10,
          type: "alquiler",
          status: "pagado",
        },
        {
          tenantId: "t3",
          periodYear: 2026,
          periodMonth: 10,
          type: "alquiler",
          status: "pagado",
        },
        {
          tenantId: "t3",
          periodYear: 2026,
          periodMonth: 11,
          type: "alquiler",
          status: "pagado",
        },
      ],
      moraPercent: 5,
      now,
    });
    expect(rows.map((r) => r.tenantId)).toEqual(["t1"]);
    expect(rows[0]?.kind).toBe("reminder_due");
  });

  it("formats Spanish reminder body", () => {
    const { subject, text } = formatPaymentEmail({
      candidate: {
        kind: "reminder_due",
        tenantId: "t1",
        tenantName: "Ana Pérez",
        unit: "A1A",
        toEmail: "ana@example.com",
        periodYear: 2026,
        periodMonth: 11,
        dueIso: "2026-12-05",
        daysOffset: 5,
        rentAmount: 10_000,
        moraAmount: 500,
      },
      siteName: "Moreta Reyes",
      landlordPhone: "809-000-0000",
    });
    expect(subject).toContain("recordatorio");
    expect(text).toContain("Ana Pérez");
    expect(text).toContain("2026-12-05");
    expect(text).toContain("809-000-0000");
  });
});
