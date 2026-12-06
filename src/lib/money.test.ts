import { describe, expect, it } from "vitest";
import { formatRd } from "./money";

describe("formatRd", () => {
  it("keeps RD$ and amount on one line with non-breaking space", () => {
    expect(formatRd(10000)).toBe("RD$\u00A010,000.00");
  });
});
