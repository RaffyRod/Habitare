import { describe, expect, it } from "vitest";
import { mapHttpError } from "./mapHttpError.js";

describe("mapHttpError", () => {
  it("maps rate limit 429 to RATE_LIMIT (not INTERNAL)", () => {
    const mapped = mapHttpError({
      statusCode: 429,
      message: "Rate limit exceeded, retry in 30 seconds",
    });
    expect(mapped.statusCode).toBe(429);
    expect(mapped.body.error).toBe("RATE_LIMIT");
    expect(mapped.body.message).toMatch(/Demasiadas solicitudes/i);
  });

  it("maps other 4xx with original message", () => {
    const mapped = mapHttpError({
      statusCode: 400,
      message: "Bad payload",
    });
    expect(mapped.statusCode).toBe(400);
    expect(mapped.body.error).toBe("HTTP_ERROR");
    expect(mapped.body.message).toBe("Bad payload");
  });

  it("maps unknown errors to INTERNAL 500", () => {
    const mapped = mapHttpError({ message: "boom" });
    expect(mapped.statusCode).toBe(500);
    expect(mapped.body.error).toBe("INTERNAL");
    expect(mapped.body.message).toBe("Error interno");
  });
});
