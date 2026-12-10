import { describe, expect, it } from "vitest";
import {
  buildTenantPaymentHistory,
  dueDateForPeriod,
  paymentNoteForLocale,
  paymentStatusLabel,
  toTimelineItem,
} from "./paymentHistory";

describe("dueDateForPeriod", () => {
  it("sets due date on payment day of the following month", () => {
    // Nov 2026 (monthIndex 10) → due Dec 5
    expect(dueDateForPeriod(2026, 10, 5)).toBe("2026-12-05");
  });

  it("rolls year when period is December", () => {
    expect(dueDateForPeriod(2026, 11, 5)).toBe("2027-01-05");
  });
});

describe("buildTenantPaymentHistory due rule", () => {
  const tenant = {
    id: "t1",
    rentAmount: 10000,
    paymentDay: 5,
    createdAt: "2025-01-01T00:00:00.000Z",
  };

  it("marks Nov rent paid Dec 2 as on time (due Dec 5)", () => {
    const rows = buildTenantPaymentHistory({
      tenant,
      year: 2026,
      monthIndex: 10,
      receipts: [
        {
          id: "r1",
          tenantId: "t1",
          type: "alquiler",
          issueDate: "2026-12-02",
          periodYear: 2026,
          periodMonth: 11,
          amount: 10000,
          status: "pagado",
        },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.due).toBe("05/12/2026");
    expect(rows[0]?.status).toBe("A tiempo");
    expect(rows[0]?.late).toBe(false);
  });

  it("receiptListedAmount prefers cobro.partialAmount for parcial", async () => {
    const { receiptListedAmount } = await import("./paymentHistory");
    expect(
      receiptListedAmount({
        id: "r1",
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-10-01",
        periodYear: 2026,
        periodMonth: 10,
        amount: 10_000,
        status: "parcial",
        details: { cobro: { partialAmount: 3_000, remainingAmount: 7_000 } },
      }),
    ).toBe(3_000);
    expect(
      receiptListedAmount({
        id: "r2",
        tenantId: "t1",
        type: "alquiler",
        issueDate: "2026-10-01",
        periodYear: 2026,
        periodMonth: 10,
        amount: 11_000,
        status: "parcial",
        details: null,
      }),
    ).toBe(11_000);
  });

  it("uses cobro.partialAmount for parcial balance (not full rent)", () => {
    const rows = buildTenantPaymentHistory({
      tenant,
      year: 2026,
      monthIndex: 10,
      receipts: [
        {
          id: "r-partial",
          tenantId: "t1",
          type: "alquiler",
          issueDate: "2026-12-10",
          periodYear: 2026,
          periodMonth: 11,
          amount: 10000,
          status: "parcial",
          details: { cobro: { partialAmount: 6000, remainingAmount: 4000 } },
        },
      ],
    });

    expect(rows).toHaveLength(1);
    expect(rows[0]?.status).toBe("Parcial");
    expect(rows[0]?.amountValue).toBe(6000);
    expect(rows[0]?.balanceValue).toBe(4000);
  });

  it("marks Nov rent paid Dec 6 as late", () => {
    const rows = buildTenantPaymentHistory({
      tenant,
      year: 2026,
      monthIndex: 10,
      receipts: [
        {
          id: "r2",
          tenantId: "t1",
          type: "alquiler",
          issueDate: "2026-12-06",
          periodYear: 2026,
          periodMonth: 11,
          amount: 10000,
          status: "pagado",
        },
      ],
    });

    expect(rows[0]?.status).toBe("Tarde");
    expect(rows[0]?.late).toBe(true);
  });
});

describe("payment locale helpers", () => {
  it("translates status labels to English", () => {
    expect(paymentStatusLabel("Pendiente", "en")).toBe("Pending");
    expect(paymentStatusLabel("A tiempo", "en")).toBe("On time");
    expect(paymentStatusLabel("A tiempo", "es")).toBe("A tiempo");
  });

  it("builds English timeline notes for on-time payments", () => {
    const rows = buildTenantPaymentHistory({
      tenant: {
        id: "t1",
        rentAmount: 10000,
        paymentDay: 5,
        createdAt: "2025-01-01T00:00:00.000Z",
      },
      year: 2026,
      monthIndex: 10,
      receipts: [
        {
          id: "r1",
          tenantId: "t1",
          type: "alquiler",
          issueDate: "2026-12-02",
          periodYear: 2026,
          periodMonth: 11,
          amount: 10000,
          status: "pagado",
        },
      ],
    });
    const row = rows[0]!;
    expect(paymentNoteForLocale(row, "en")).toMatch(/Paid 3 days before due/i);
    expect(toTimelineItem(row, "en").note).toMatch(/Paid 3 days before due/i);
    expect(toTimelineItem(row, "en").status).toBe("On time");
  });
});
