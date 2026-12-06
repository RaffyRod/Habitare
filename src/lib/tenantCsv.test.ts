import { describe, expect, it } from "vitest";
import { parseTenantCsv } from "./tenantCsv";

describe("parseTenantCsv", () => {
  it("parses tenant rows from csv", () => {
    const csv = `section,apartment,fullName,phone,rentAmount,paymentDay,contractExpiresOn
A,5A,Juan Pérez,8091112222,9000,5,2027-01-01
B,2B,Ana López,,8500,10,`;
    const rows = parseTenantCsv(csv);
    expect(rows).toHaveLength(2);
    expect(rows[0]).toMatchObject({
      section: "A",
      apartment: "5A",
      fullName: "Juan Pérez",
      rentAmount: 9000,
      paymentDay: 5,
    });
    expect(rows[1]?.phone).toBeNull();
    expect(rows[1]?.contractExpiresOn).toBeNull();
  });

  it("rejects csv without required headers", () => {
    expect(() => parseTenantCsv("a,b\n1,2")).toThrow(/inválido/i);
  });
});
