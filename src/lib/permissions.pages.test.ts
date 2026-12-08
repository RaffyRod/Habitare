import { describe, expect, it } from "vitest";
import {
  formatPageAccessSummary,
  pageAccessCountLabel,
  pageKeysFrom,
} from "./permissions";

describe("page access helpers", () => {
  it("counts and summarizes assignable pages", () => {
    const perms = [
      "pages.dashboard",
      "pages.tenants",
      "receipts.view",
      "pages.payments",
    ];
    expect(pageKeysFrom(perms)).toEqual([
      "pages.dashboard",
      "pages.tenants",
      "pages.payments",
    ]);
    expect(pageAccessCountLabel("subadmin", perms)).toBe("3 pantallas");
    expect(formatPageAccessSummary(perms)).toBe(
      "Dashboard · Inquilinos · Pagos",
    );
  });

  it("labels admin as all pages", () => {
    expect(pageAccessCountLabel("admin", [])).toBe("Todas");
  });
});
