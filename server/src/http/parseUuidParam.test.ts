import { describe, expect, it } from "vitest";
import { ZodError } from "zod";
import { parseUuidParam } from "./schemas.js";

describe("parseUuidParam", () => {
  it("accepts a valid UUID", () => {
    const id = "c039b942-fd2e-4bc6-a3e9-a2fe7b03d9f5";
    expect(parseUuidParam(id)).toBe(id);
  });

  it("rejects non-UUID path ids with Id inválido", () => {
    expect(() => parseUuidParam("not-a-uuid")).toThrow(ZodError);
    try {
      parseUuidParam("not-a-uuid");
    } catch (err) {
      expect(err).toBeInstanceOf(ZodError);
      expect((err as ZodError).issues[0]?.message).toBe("Id inválido");
    }
  });
});
