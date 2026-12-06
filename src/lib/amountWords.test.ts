import { describe, expect, it } from "vitest";
import {
  amountToDominicanPesosWords,
  integerToSpanishWords,
} from "./amountWords";

describe("integerToSpanishWords", () => {
  it("handles small and compound values", () => {
    expect(integerToSpanishWords(0)).toBe("cero");
    expect(integerToSpanishWords(1)).toBe("uno");
    expect(integerToSpanishWords(16)).toBe("dieciséis");
    expect(integerToSpanishWords(21)).toBe("veintiuno");
    expect(integerToSpanishWords(37)).toBe("treinta y siete");
    expect(integerToSpanishWords(100)).toBe("cien");
    expect(integerToSpanishWords(101)).toBe("ciento uno");
    expect(integerToSpanishWords(500)).toBe("quinientos");
  });

  it("handles thousands used in rents", () => {
    expect(integerToSpanishWords(1000)).toBe("mil");
    expect(integerToSpanishWords(10000)).toBe("diez mil");
    expect(integerToSpanishWords(10500)).toBe("diez mil quinientos");
    expect(integerToSpanishWords(21500)).toBe("veintiún mil quinientos");
  });
});

describe("amountToDominicanPesosWords", () => {
  it("syncs letters with cents for typical rent edits", () => {
    expect(amountToDominicanPesosWords(10000)).toBe(
      "Diez mil pesos dominicanos con 00/100",
    );
    expect(amountToDominicanPesosWords(10500)).toBe(
      "Diez mil quinientos pesos dominicanos con 00/100",
    );
    expect(amountToDominicanPesosWords(10500.5)).toBe(
      "Diez mil quinientos pesos dominicanos con 50/100",
    );
  });

  it("uses singular for one peso and apocope before pesos", () => {
    expect(amountToDominicanPesosWords(1)).toBe(
      "Un peso dominicano con 00/100",
    );
    expect(amountToDominicanPesosWords(21)).toBe(
      "Veintiún pesos dominicanos con 00/100",
    );
  });

  it("clamps invalid totals", () => {
    expect(amountToDominicanPesosWords(-10)).toBe(
      "Cero pesos dominicanos con 00/100",
    );
  });
});
