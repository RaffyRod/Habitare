import { describe, expect, it } from "vitest";
import {
  buildReceiptNumber,
  matchesReceiptSearch,
  nextReceiptSequence,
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

describe("buildReceiptNumber", () => {
  it("formats first receipt for issue year", () => {
    expect(
      buildReceiptNumber({ initials: "MR", sequence: 1, year: 2026 }),
    ).toBe("MR/0012026");
  });

  it("pads sequence to 3 digits", () => {
    expect(
      buildReceiptNumber({ initials: "MR", sequence: 12, year: 2026 }),
    ).toBe("MR/0122026");
  });
});

describe("nextReceiptSequence", () => {
  it("starts at 1 when tenant has no receipts", () => {
    expect(nextReceiptSequence(0)).toBe(1);
  });
});

describe("matchesReceiptSearch", () => {
  const row = {
    number: "MR/0012026",
    tenantName: "Frank Encarnacion Pérez",
    apartment: "1A",
  };

  it("matches by receipt number", () => {
    expect(matchesReceiptSearch("MR/001", row)).toBe(true);
  });

  it("matches by tenant + number tokens", () => {
    expect(matchesReceiptSearch("Frank MR/0012026", row)).toBe(true);
  });

  it("rejects unrelated query", () => {
    expect(matchesReceiptSearch("Emily 999", row)).toBe(false);
  });
});
