import { afterEach, describe, expect, it } from "vitest";
import {
  POST_LOGIN_RETURN_KEY,
  consumePostLoginPath,
  isRestorableAppPath,
  pathForAccessCheck,
  rememberPostLoginPath,
} from "./postLoginReturn";

describe("postLoginReturn", () => {
  afterEach(() => {
    sessionStorage.removeItem(POST_LOGIN_RETURN_KEY);
  });

  it("pathForAccessCheck strips query and hash", () => {
    expect(pathForAccessCheck("/ganancias?year=2026")).toBe("/ganancias");
    expect(pathForAccessCheck("/recibo?tenantId=1#x")).toBe("/recibo");
  });

  it("rejects login/setup roots", () => {
    expect(isRestorableAppPath("/login")).toBe(false);
    expect(isRestorableAppPath("/setup")).toBe(false);
    expect(isRestorableAppPath("/")).toBe(false);
    expect(isRestorableAppPath("/ganancias")).toBe(true);
    expect(isRestorableAppPath("/notificaciones/mora")).toBe(true);
  });

  it("remember + consume is one-shot and keeps query", () => {
    rememberPostLoginPath("/recibo?tenantId=abc");
    expect(consumePostLoginPath()).toBe("/recibo?tenantId=abc");
    expect(consumePostLoginPath()).toBeNull();
  });

  it("ignores blocked paths when remembering", () => {
    rememberPostLoginPath("/login");
    expect(sessionStorage.getItem(POST_LOGIN_RETURN_KEY)).toBeNull();
  });
});
