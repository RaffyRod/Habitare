import { describe, expect, it } from "vitest";
import { updateUnitBodySchema } from "./schemas.js";

describe("updateUnitBodySchema", () => {
  it("rejects an empty patch", () => {
    const parsed = updateUnitBodySchema.safeParse({});
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(parsed.error.issues[0]?.message).toBe(
        "No hay cambios para guardar",
      );
    }
  });

  it("rejects unknown keys in Spanish", () => {
    const parsed = updateUnitBodySchema.safeParse({
      occupancyStatus: "nope",
    });
    expect(parsed.success).toBe(false);
    if (!parsed.success) {
      expect(
        parsed.error.issues.some((i) =>
          i.message.includes("Campos no permitidos"),
        ),
      ).toBe(true);
    }
  });

  it("accepts a real notes update", () => {
    const parsed = updateUnitBodySchema.safeParse({ notes: "ok" });
    expect(parsed.success).toBe(true);
    if (parsed.success) {
      expect(parsed.data).toEqual({
        section: undefined,
        apartment: undefined,
        notes: "ok",
        isActive: undefined,
      });
    }
  });
});
