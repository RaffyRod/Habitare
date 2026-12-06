import { describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import {
  canAccessPath,
  homePathFor,
  visibleNavFor,
} from "./pageAccess";

describe("pageAccess", () => {
  const historyOnly: AuthUser = {
    id: "u-solo",
    username: "solo",
    displayName: "Solo Historial",
    email: null,
    role: "operator",
    permissions: ["pages.receipts_history", "receipts.view", "tenants.view"],
  };

  const admin: AuthUser = {
    id: "u-admin",
    username: "admin",
    displayName: "Admin",
    email: null,
    role: "admin",
    permissions: [],
  };

  it("limits nav to historial only when that is the sole page grant", () => {
    const nav = visibleNavFor(historyOnly);
    expect(nav.map((n) => n.to)).toEqual(["/historial"]);
    expect(homePathFor(historyOnly)).toBe("/historial");
    expect(canAccessPath(historyOnly, "/dashboard")).toBe(false);
    expect(canAccessPath(historyOnly, "/historial")).toBe(true);
  });

  it("allows admin every page", () => {
    expect(visibleNavFor(admin).length).toBeGreaterThan(5);
    expect(canAccessPath(admin, "/configuracion")).toBe(true);
    expect(homePathFor(admin)).toBe("/dashboard");
  });
});
