import { describe, expect, it } from "vitest";
import {
  buildTenantPaymentHistory,
  dueDateForPeriod,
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
