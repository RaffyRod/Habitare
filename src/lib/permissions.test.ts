import { describe, expect, it } from "vitest";
import {
  defaultPermissionsForRole,
  hasPermission,
  PERMISSION_KEYS,
} from "./permissions";

describe("client permissions", () => {
  it("defaults subadmin with pages and generate receipts", () => {
    expect(defaultPermissionsForRole("subadmin")).toContain(
      "pages.receipts_new",
    );
    expect(defaultPermissionsForRole("subadmin")).toContain(
      "receipts.generate",
    );
    expect(defaultPermissionsForRole("subadmin")).not.toContain("users.manage");
    expect(defaultPermissionsForRole("subadmin")).not.toContain("pages.config");
    expect(defaultPermissionsForRole("subadmin")).not.toContain(
      "pages.ganancias",
    );
  });

  it("keeps ganancias admin-only by default", () => {
    expect(defaultPermissionsForRole("admin")).toContain("pages.ganancias");
    expect(defaultPermissionsForRole("operator")).not.toContain(
      "pages.ganancias",
    );
    expect(hasPermission([], "pages.ganancias", "admin")).toBe(true);
    expect(hasPermission([], "pages.ganancias", "operator")).toBe(false);
  });

  it("admin has all keys via hasPermission", () => {
    expect(hasPermission([], "receipts.generate", "admin")).toBe(true);
    expect(PERMISSION_KEYS.length).toBeGreaterThan(5);
  });

  it("checks explicit grants for non-admin", () => {
    expect(
      hasPermission(["receipts.view"], "receipts.generate", "subadmin"),
    ).toBe(false);
    expect(
      hasPermission(["receipts.generate"], "receipts.generate", "subadmin"),
    ).toBe(true);
  });
});
