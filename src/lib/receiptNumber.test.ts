import { describe, expect, it } from "vitest";
import {
  buildReceiptNumber,
  matchesReceiptSearch,
  nextReceiptSequence,
  receiptUnitPart,
  siteInitials,
} from "./receiptNumber";

describe("siteInitials", () => {
  it("builds MR from Moreta Reyes", () => {
    expect(siteInitials("Moreta Reyes")).toBe("MR");
  });

  it("ignores accents", () => {
    expect(siteInitials("José Pérez")).toBe("JP");
  });
});

describe("receiptUnitPart", () => {
  it("keeps section and apartment alphanumeric", () => {
    expect(receiptUnitPart("A")).toBe("A");
    expect(receiptUnitPart("1A")).toBe("1A");
    expect(receiptUnitPart(" 2-b ")).toBe("2B");
  });
});

describe("buildReceiptNumber", () => {
  it("includes section and apartment in the number", () => {
    expect(
      buildReceiptNumber({
        initials: "MR",
        section: "A",
        apartment: "1A",
        sequence: 1,
        year: 2026,
      }),
    ).toBe("MR/A-1A/0012026");
  });

  it("pads sequence to 3 digits", () => {
    expect(
      buildReceiptNumber({
        initials: "MR",
        section: "B",
        apartment: "3C",
        sequence: 12,
        year: 2026,
      }),
    ).toBe("MR/B-3C/0122026");
  });
});

describe("nextReceiptSequence", () => {
  it("starts at 1 when tenant has no receipts", () => {
    expect(nextReceiptSequence(0)).toBe(1);
  });
});

describe("matchesReceiptSearch", () => {
  const row = {
    number: "MR/A-1A/0012026",
    tenantName: "Frank Encarnacion Pérez",
    apartment: "1A",
  };

  it("matches by receipt number", () => {
    expect(matchesReceiptSearch("MR/A-1A", row)).toBe(true);
  });

  it("matches by tenant + number tokens", () => {
    expect(matchesReceiptSearch("Frank MR/A-1A/0012026", row)).toBe(true);
  });

  it("rejects unrelated query", () => {
    expect(matchesReceiptSearch("Emily 999", row)).toBe(false);
  });
});
