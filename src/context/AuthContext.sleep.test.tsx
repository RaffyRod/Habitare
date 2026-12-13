import { act, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import type { AuthUser } from "../lib/auth";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { consumeAuthReason } from "../lib/api";
import {
  AUTH_SESSION_KEY,
  clearAuthSession,
  writeAuthSession,
} from "../lib/authSession";
import {
  POST_LOGIN_RETURN_KEY,
  consumePostLoginPath,
} from "../lib/postLoginReturn";
import { SLEEP_LOGOUT_MESSAGE } from "../lib/sessionSleep";
import { AuthProvider, useAuth } from "./AuthContext";

const sample: AuthUser = {
  id: "u1",
  username: "admin",
  displayName: "Admin",
  email: null,
  role: "admin",
  permissions: ["pages.dashboard"],
};

function Probe() {
  const { user, token } = useAuth();
  return (
    <div>
      <span data-testid="user">{user?.username ?? "none"}</span>
      <span data-testid="token">{token ? "yes" : "no"}</span>
    </div>
  );
}

describe("AuthProvider sleep logout", () => {
  afterEach(() => {
    clearAuthSession();
    sessionStorage.removeItem(AUTH_SESSION_KEY);
    sessionStorage.removeItem(POST_LOGIN_RETURN_KEY);
    consumeAuthReason();
    consumePostLoginPath();
  });

  it("clears session, stores reason, and remembers path on resume", async () => {
    writeAuthSession(sample, "tok-sleep");
    render(
      <MemoryRouter initialEntries={["/ganancias?year=2026"]}>
        <AuthProvider>
          <Routes>
            <Route path="/ganancias" element={<Probe />} />
          </Routes>
        </AuthProvider>
      </MemoryRouter>,
    );

    expect(screen.getByTestId("user")).toHaveTextContent("admin");
    expect(screen.getByTestId("token")).toHaveTextContent("yes");

    act(() => {
      document.dispatchEvent(new Event("resume"));
    });

    await waitFor(() => {
      expect(screen.getByTestId("user")).toHaveTextContent("none");
      expect(screen.getByTestId("token")).toHaveTextContent("no");
    });
    expect(consumeAuthReason()).toBe(SLEEP_LOGOUT_MESSAGE);
    expect(consumePostLoginPath()).toBe("/ganancias?year=2026");
  });
});
