import { afterEach, describe, expect, it, vi } from "vitest";
import {
  apiRequest,
  consumeAuthReason,
  resetUnauthorizedGate,
  setAuthReason,
  UNAUTHORIZED_EVENT,
} from "./api";

describe("api auth session helpers", () => {
  afterEach(() => {
    sessionStorage.clear();
    resetUnauthorizedGate();
    vi.unstubAllGlobals();
  });

  it("set/consumeAuthReason is one-shot", () => {
    setAuthReason("Sesión cerrada por sleep");
    expect(consumeAuthReason()).toBe("Sesión cerrada por sleep");
    expect(consumeAuthReason()).toBeNull();
  });

  it("401 with bearer token dispatches unauthorized once and stores reason", async () => {
    const handler = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: "UNAUTHORIZED",
          message: "Sesión expirada. Vuelve a iniciar sesión.",
        }),
      }),
    );

    await expect(
      apiRequest("/api/tenants", { token: "dead-token" }),
    ).rejects.toMatchObject({
      status: 401,
      message: "Sesión expirada. Vuelve a iniciar sesión.",
    });
    await expect(
      apiRequest("/api/tenants", { token: "dead-token" }),
    ).rejects.toMatchObject({ status: 401 });

    expect(handler).toHaveBeenCalledTimes(1);
    expect(consumeAuthReason()).toBe(
      "Sesión expirada. Vuelve a iniciar sesión.",
    );

    window.removeEventListener(UNAUTHORIZED_EVENT, handler);
  });

  it("401 on login does not force session-expired logout", async () => {
    const handler = vi.fn();
    window.addEventListener(UNAUTHORIZED_EVENT, handler);
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: "UNAUTHORIZED",
          message: "Credenciales incorrectas",
        }),
      }),
    );

    await expect(
      apiRequest("/api/auth/login", {
        method: "POST",
        body: { username: "a", password: "b" },
        token: null,
      }),
    ).rejects.toMatchObject({ message: "Credenciales incorrectas" });

    expect(handler).not.toHaveBeenCalled();
    expect(consumeAuthReason()).toBeNull();
    window.removeEventListener(UNAUTHORIZED_EVENT, handler);
  });
});
