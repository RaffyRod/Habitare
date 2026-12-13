import { describe, expect, it } from "vitest";
import { ForbiddenError } from "./errors.js";
import {
  assertCanManageUsers,
  assertCanManageWorkGroups,
  assertCanPerform,
  assertHasPermission,
  canManageUsers,
  canPerform,
  hasPermission,
  roleDisplayLabel,
  rolePermissionSummary,
} from "./permissions.js";

describe("permissions", () => {
  it("grants admin full CRUD and every named permission", () => {
    expect(canPerform("admin", "read")).toBe(true);
    expect(canPerform("admin", "create")).toBe(true);
    expect(canPerform("admin", "update")).toBe(true);
    expect(canPerform("admin", "delete")).toBe(true);
    expect(canManageUsers("admin")).toBe(true);
    expect(hasPermission("admin", "receipts.generate")).toBe(true);
  });

  it("grants super_admin the same privileged access as admin", () => {
    expect(canPerform("super_admin", "delete")).toBe(true);
    expect(canManageUsers("super_admin")).toBe(true);
    expect(hasPermission("super_admin", "users.manage")).toBe(true);
    expect(hasPermission("super_admin", "pages.ganancias")).toBe(true);
    expect(roleDisplayLabel("super_admin")).toBe("Super admin");
  });

  it("allows subadmin only when grant includes the permission", () => {
    const holder = {
      role: "subadmin" as const,
      permissions: ["receipts.generate" as const, "tenants.view" as const],
    };
    expect(hasPermission(holder, "receipts.generate")).toBe(true);
    expect(hasPermission(holder, "tenants.deactivate")).toBe(false);
    expect(canManageUsers("subadmin", holder.permissions)).toBe(false);
  });

  it("denies subadmin CRUD when grants list is omitted (no legacy free-pass)", () => {
    expect(canPerform("subadmin", "create")).toBe(false);
    expect(canPerform("subadmin", "read")).toBe(false);
    expect(canPerform("subadmin", "update")).toBe(false);
  });

  it("allows subadmin create when grants include a create permission", () => {
    expect(
      canPerform("subadmin", "create", ["receipts.generate", "tenants.view"]),
    ).toBe(true);
    expect(canPerform("subadmin", "read", ["tenants.view"])).toBe(true);
  });

  it("rejects missing role", () => {
    expect(canPerform(null, "read")).toBe(false);
    expect(canManageUsers(undefined)).toBe(false);
  });

  it("assertCanPerform throws for forbidden update", () => {
    expect(() => assertCanPerform("subadmin", "update")).toThrow(
      ForbiddenError,
    );
  });

  it("assertHasPermission throws when generate is missing", () => {
    expect(() =>
      assertHasPermission(
        { role: "subadmin", permissions: ["receipts.view"] },
        "receipts.generate",
      ),
    ).toThrow(ForbiddenError);
  });

  it("assertCanManageUsers throws for subadmin", () => {
    expect(() => assertCanManageUsers("subadmin")).toThrow(ForbiddenError);
  });

  it("assertCanManageWorkGroups throws for subadmin", () => {
    expect(() => assertCanManageWorkGroups("subadmin")).toThrow(ForbiddenError);
  });

  it("exposes readable role labels", () => {
    expect(roleDisplayLabel("admin")).toBe("Administrador");
    expect(roleDisplayLabel("subadmin")).toBe("Subadministrador");
    expect(rolePermissionSummary("subadmin", ["receipts.generate"])).toContain(
      "generar recibos",
    );
  });
});
