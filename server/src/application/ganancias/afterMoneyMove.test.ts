import { describe, expect, it, vi } from "vitest";
import {
  earliestPeriodFromIsoDates,
  maintenanceLedgerMonth,
  notifyMoneyMove,
  notifyMoneyMoveRange,
  periodFromIsoDate,
} from "./afterMoneyMove.js";

describe("afterMoneyMove", () => {
  it("periodFromIsoDate parses calendar date", () => {
    expect(periodFromIsoDate("2026-03-15")).toEqual({ year: 2026, month: 3 });
    expect(periodFromIsoDate("bad")).toBeNull();
    expect(periodFromIsoDate("2026-13-01")).toBeNull();
  });

  it("maintenanceLedgerMonth prefers explicit periodMonth", () => {
    expect(
      maintenanceLedgerMonth({
        periodMonth: 7,
        performedOn: "2026-03-10",
      }),
    ).toBe(7);
    expect(
      maintenanceLedgerMonth({
        periodMonth: null,
        performedOn: "2026-11-02",
      }),
    ).toBe(11);
  });

  it("notifyMoneyMove invokes hook for valid month", async () => {
    const hook = vi.fn(async () => undefined);
    await notifyMoneyMove(hook, 2026, 3);
    expect(hook).toHaveBeenCalledWith(2026, 3);
  });

  it("notifyMoneyMove skips invalid month and missing hook", async () => {
    const hook = vi.fn(async () => undefined);
    await notifyMoneyMove(undefined, 2026, 3);
    await notifyMoneyMove(hook, 2026, 0);
    await notifyMoneyMove(hook, 2026, 13);
    expect(hook).not.toHaveBeenCalled();
  });

  it("notifyMoneyMove swallows hook errors", async () => {
    const hook = vi.fn(async () => {
      throw new Error("ledger down");
    });
    await expect(notifyMoneyMove(hook, 2026, 4)).resolves.toBeUndefined();
    expect(hook).toHaveBeenCalledOnce();
  });

  it("notifyMoneyMoveRange refreshes from start through now", async () => {
    const hook = vi.fn(async () => undefined);
    await notifyMoneyMoveRange(hook, 2026, 11, new Date(2026, 11, 12));
    expect(hook).toHaveBeenCalledWith(2026, 11);
    expect(hook).toHaveBeenCalledWith(2026, 12);
    expect(hook).toHaveBeenCalledTimes(2);
  });

  it("earliestPeriodFromIsoDates picks the oldest month", () => {
    expect(
      earliestPeriodFromIsoDates(
        ["2026-06-01", null, "2025-12-15"],
        new Date(2026, 11, 12),
      ),
    ).toEqual({ year: 2025, month: 12 });
  });
});
