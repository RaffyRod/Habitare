import { describe, expect, it } from "vitest";
import {
  daysUntilContractExpiry,
  resolveExpiryFilterForTenants,
  tenantMatchesExpiryFilter,
} from "./tenantExpiry";

/** Fixed local noon so calendar-day math is stable in CI. */
const NOW = new Date(2026, 5, 15, 12, 0, 0); // 15 Jun 2026

function isoOffset(days: number): string {
  const d = new Date(2026, 5, 15 + days);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

describe("daysUntilContractExpiry", () => {
  it("1. today is 0 days", () => {
    expect(daysUntilContractExpiry(isoOffset(0), NOW)).toBe(0);
  });

  it("2. exactly 30 days ahead is 30", () => {
    expect(daysUntilContractExpiry(isoOffset(30), NOW)).toBe(30);
  });

  it("3. yesterday is negative", () => {
    expect(daysUntilContractExpiry(isoOffset(-1), NOW)).toBe(-1);
  });
});

describe("tenantMatchesExpiryFilter ≤30", () => {
  it("4. includes day 0 and day 30", () => {
    expect(tenantMatchesExpiryFilter(isoOffset(0), "30", NOW)).toBe(true);
    expect(tenantMatchesExpiryFilter(isoOffset(30), "30", NOW)).toBe(true);
  });

  it("5. excludes day 31 and overdue", () => {
    expect(tenantMatchesExpiryFilter(isoOffset(31), "30", NOW)).toBe(false);
    expect(tenantMatchesExpiryFilter(isoOffset(-1), "30", NOW)).toBe(false);
  });

  it("6. null / empty expiry never matches a window", () => {
    expect(tenantMatchesExpiryFilter(null, "30", NOW)).toBe(false);
    expect(tenantMatchesExpiryFilter(undefined, "30", NOW)).toBe(false);
    expect(tenantMatchesExpiryFilter("", "30", NOW)).toBe(false);
  });
});

describe("resolveExpiryFilterForTenants (break attempts)", () => {
  it("7. deep-link 30 with a match stays 30", () => {
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [{ isActive: true, contractExpiresOn: isoOffset(10) }],
        { now: NOW },
      ),
    ).toBe("30");
  });

  it("8. deep-link 30 with zero matches falls back to all", () => {
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [
          { isActive: true, contractExpiresOn: isoOffset(45) },
          { isActive: true, contractExpiresOn: null },
          { isActive: true, contractExpiresOn: isoOffset(-5) },
        ],
        { now: NOW },
      ),
    ).toBe("all");
  });

  it("9. only inactive match + status=active → all (card must not lie)", () => {
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [{ isActive: false, contractExpiresOn: isoOffset(5) }],
        { statusFilter: "active", now: NOW },
      ),
    ).toBe("all");
  });

  it("10. empty windows fall back to all; all stays all", () => {
    expect(resolveExpiryFilterForTenants("30", [], { now: NOW })).toBe("all");
    expect(
      resolveExpiryFilterForTenants(
        "90",
        [{ isActive: true, contractExpiresOn: isoOffset(120) }],
        { now: NOW },
      ),
    ).toBe("all");
    expect(
      resolveExpiryFilterForTenants(
        "overdue",
        [{ isActive: true, contractExpiresOn: isoOffset(5) }],
        { now: NOW },
      ),
    ).toBe("all");
    expect(
      resolveExpiryFilterForTenants(
        "overdue",
        [{ isActive: true, contractExpiresOn: isoOffset(-3) }],
        { now: NOW },
      ),
    ).toBe("overdue");
    expect(
      resolveExpiryFilterForTenants(
        "all",
        [{ isActive: true, contractExpiresOn: isoOffset(5) }],
        { now: NOW },
      ),
    ).toBe("all");
  });

  it("11. inactive status can keep 30 when an inactive lease matches", () => {
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [{ isActive: false, contractExpiresOn: isoOffset(7) }],
        { statusFilter: "inactive", now: NOW },
      ),
    ).toBe("30");
  });

  it("12. boundary: day 30 counts; day 31 does not (dashboard parity)", () => {
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [{ isActive: true, contractExpiresOn: isoOffset(30) }],
        { now: NOW },
      ),
    ).toBe("30");
    expect(
      resolveExpiryFilterForTenants(
        "30",
        [{ isActive: true, contractExpiresOn: isoOffset(31) }],
        { now: NOW },
      ),
    ).toBe("all");
  });
});
