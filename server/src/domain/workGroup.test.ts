import { describe, expect, it } from "vitest";
import { slugifyGroupName } from "./workGroup.js";

describe("slugifyGroupName", () => {
  it("normalizes accents and spaces", () => {
    expect(slugifyGroupName("  Mantenimiento General  ")).toBe(
      "mantenimiento-general",
    );
    expect(slugifyGroupName("Área Técnica")).toBe("area-tecnica");
  });
});
