import { describe, expect, it } from "vitest";
import { pickBestApt, pickWorstApt } from "./gananciasRank";

describe("gananciasRank", () => {
  it("breaks Menor neto ties by highest rent shortfall", () => {
    const rows = [
      { id: "acedy", net: 0, income: 0, faltante: 4_500 },
      { id: "paulemon", net: 0, income: 0, faltante: 7_500 },
      { id: "angelita", net: 0, income: 0, faltante: 9_000 },
      { id: "paid", net: 8_000, income: 8_000, faltante: 0 },
    ];
    expect(pickWorstApt(rows)?.id).toBe("angelita");
    expect(pickBestApt(rows)?.id).toBe("paid");
  });
});
