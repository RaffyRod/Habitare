import { describe, expect, it } from "vitest";
import {
  authenticate,
  canCreateData,
  canDeleteData,
  canEditExistingData,
  canManageConfig,
  canManageUsers,
  canPrintReceipts,
  roleDisplayLabel,
  type AuthUser,
} from "./auth";

describe("authenticate", () => {
  it("rejects empty credentials", () => {
    expect(authenticate("", "")).toEqual({
      ok: false,
      error: "Usuario y contraseña son obligatorios",
    });
  });

  it("rejects wrong password", () => {
    expect(authenticate("admin", "wrong")).toEqual({
      ok: false,
      error: "Credenciales incorrectas",
    });
  });

  it("accepts admin credentials", () => {
    const result = authenticate("admin", "admin123");
    expect(result.ok).toBe(true);
    if (result.ok) {
      expect(result.user.role).toBe("admin");
      expect(result.user.username).toBe("admin");
    }
  });

  it("is case-insensitive on username", () => {
    const result = authenticate("Admin", "admin123");
    expect(result.ok).toBe(true);
  });
});

describe("permissions", () => {
  const admin: AuthUser = {
    id: "u-admin",
    username: "admin",
    displayName: "Mariel",
    email: null,
    role: "admin",
    permissions: [],
  };
  const subadmin: AuthUser = {
    id: "u-sub",
    username: "creyes",
    displayName: "Carlos",
    email: null,
    role: "subadmin",
    permissions: ["receipts.generate", "tenants.view"],
  };
  const noGenerate: AuthUser = {
    id: "u-op",
    username: "viewer",
    displayName: "Viewer",
    email: null,
    role: "operator",
    permissions: ["receipts.view", "tenants.view"],
  };

  it("allows print only with receipts.generate", () => {
    expect(canPrintReceipts(admin)).toBe(true);
    expect(canPrintReceipts(subadmin)).toBe(true);
    expect(canPrintReceipts(noGenerate)).toBe(false);
    expect(canPrintReceipts(null)).toBe(false);
  });

  it("allows config and user management only for admin", () => {
    expect(canManageConfig(admin)).toBe(true);
    expect(canManageConfig(subadmin)).toBe(false);
    expect(canManageUsers(admin)).toBe(true);
    expect(canManageUsers(subadmin)).toBe(false);
  });

  it("treats super_admin as privileged for management and deletes", () => {
    const superAdmin: AuthUser = {
      ...admin,
      id: "u-super",
      username: "superadmin",
      role: "super_admin",
    };
    expect(canManageUsers(superAdmin)).toBe(true);
    expect(canManageConfig(superAdmin)).toBe(true);
    expect(canDeleteData(superAdmin)).toBe(true);
    expect(roleDisplayLabel("super_admin")).toBe("Super admin");
  });

  it("derives create/edit/delete from grants", () => {
    expect(canCreateData(subadmin)).toBe(true);
    expect(canEditExistingData(subadmin)).toBe(false);
    expect(canDeleteData(subadmin)).toBe(false);
    expect(canEditExistingData(admin)).toBe(true);
    expect(canDeleteData(admin)).toBe(true);
  });

  it("labels subadmin correctly", () => {
    expect(roleDisplayLabel("subadmin")).toBe("Subadministrador");
  });
});
