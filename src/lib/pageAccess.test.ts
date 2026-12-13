import { describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import { canAccessPath, homePathFor, visibleNavFor } from "./pageAccess";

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
    expect(visibleNavFor(admin).map((n) => n.to)).not.toContain(
      "/configuracion",
    );
    expect(canAccessPath(admin, "/configuracion")).toBe(true);
    expect(canAccessPath(admin, "/acciones")).toBe(true);
    expect(canAccessPath(admin, "/ganancias")).toBe(true);
    expect(canAccessPath(admin, "/usuarios")).toBe(true);
    expect(homePathFor(admin)).toBe("/dashboard");
  });

  it("keeps config, audit, ganancias and users out of segmented nav", () => {
    const paths = visibleNavFor(admin).map((n) => n.to);
    expect(paths).not.toContain("/configuracion");
    expect(paths).not.toContain("/acciones");
    expect(paths).not.toContain("/ganancias");
    expect(paths).not.toContain("/usuarios");
  });

  it("denies users page without users.manage", () => {
    expect(canAccessPath(historyOnly, "/usuarios")).toBe(false);
  });

  it("denies ganancias to operators without the page grant", () => {
    expect(canAccessPath(historyOnly, "/ganancias")).toBe(false);
  });

  it("denies unknown paths even when authenticated", () => {
    expect(canAccessPath(historyOnly, "/recibo/anything")).toBe(false);
    expect(canAccessPath(admin, "/setup-unknown")).toBe(false);
  });

  it("allows expediente under inquilinos with tenants page grant", () => {
    const tenantsUser: AuthUser = {
      ...historyOnly,
      permissions: ["pages.tenants", "tenants.view"],
    };
    expect(canAccessPath(tenantsUser, "/inquilinos/abc/expediente")).toBe(true);
    expect(canAccessPath(historyOnly, "/inquilinos/abc/expediente")).toBe(
      false,
    );
  });
});
