import { describe, expect, it } from "vitest";
import {
  defaultPermissionsForRole,
  expandPermissionsWithPageImplies,
  isPermissionKey,
  PERMISSION_KEYS,
} from "./permissionCatalog.js";

describe("permissionCatalog", () => {
  it("includes page and generate receipts permissions", () => {
    expect(PERMISSION_KEYS).toContain("pages.receipts_history");
    expect(PERMISSION_KEYS).toContain("receipts.generate");
    expect(isPermissionKey("receipts.generate")).toBe(true);
    expect(isPermissionKey("nope")).toBe(false);
  });

  it("expands historial page to receipts.view", () => {
    expect(
      expandPermissionsWithPageImplies(["pages.receipts_history"]),
    ).toEqual(
      expect.arrayContaining([
        "pages.receipts_history",
        "receipts.view",
        "tenants.view",
      ]),
    );
  });

  it("gives subadmin generate by default but not user management", () => {
    const perms = defaultPermissionsForRole("subadmin");
    expect(perms).toContain("pages.receipts_new");
    expect(perms).toContain("receipts.generate");
    expect(perms).not.toContain("users.manage");
    expect(perms).not.toContain("pages.config");
    expect(perms).not.toContain("pages.ganancias");
  });

  it("expands ganancias page to receipts/maintenance/tenants view", () => {
    expect(PERMISSION_KEYS).toContain("pages.ganancias");
    expect(expandPermissionsWithPageImplies(["pages.ganancias"])).toEqual(
      expect.arrayContaining([
        "pages.ganancias",
        "receipts.view",
        "maintenance.view",
        "tenants.view",
      ]),
    );
  });

  it("pages.config does not imply users.manage or groups.manage", () => {
    const perms = expandPermissionsWithPageImplies(["pages.config"]);
    expect(perms).toEqual(
      expect.arrayContaining(["pages.config", "config.manage", "audit.view"]),
    );
    expect(perms).not.toContain("users.manage");
    expect(perms).not.toContain("groups.manage");
  });

  it("gives admin the full catalog", () => {
    expect(defaultPermissionsForRole("admin")).toHaveLength(
      PERMISSION_KEYS.length,
    );
  });
});
