import { afterEach, describe, expect, it } from "vitest";
import type { AuthUser } from "./auth";
import {
  AUTH_SESSION_KEY,
  clearAuthSession,
  readAuthSession,
  writeAuthSession,
} from "./authSession";

const sample: AuthUser = {
  id: "u1",
  username: "admin",
  displayName: "Admin",
  email: null,
  role: "admin",
  permissions: ["pages.dashboard"],
};

describe("authSession", () => {
  afterEach(() => {
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  });

  it("round-trips a valid session", () => {
    writeAuthSession(sample, "tok-1");
    expect(readAuthSession()).toEqual({ token: "tok-1", user: sample });
  });

  it("returns null for garbage or missing payload", () => {
    expect(readAuthSession()).toBeNull();
    sessionStorage.setItem(AUTH_SESSION_KEY, "{not-json");
    expect(readAuthSession()).toBeNull();
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ token: "" }));
    expect(readAuthSession()).toBeNull();
  });

  it("clearAuthSession removes storage", () => {
    writeAuthSession(sample, "tok-1");
    clearAuthSession();
    expect(readAuthSession()).toBeNull();
  });
});
