import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AuthProvider } from "../context/AuthContext";
import { LocaleProvider } from "../context/LocaleContext";
import { ThemeProvider } from "../context/ThemeContext";
import { setAuthReason } from "../lib/api";
import { clearAuthSession } from "../lib/authSession";
import {
  POST_LOGIN_RETURN_KEY,
  rememberPostLoginPath,
} from "../lib/postLoginReturn";
import { SLEEP_LOGOUT_MESSAGE } from "../lib/sessionSleep";
import { markSetupComplete } from "../lib/setupState";
import { LoginPage } from "./LoginPage";

function renderLogin(initialPath = "/login") {
  return render(
    <ThemeProvider>
      <LocaleProvider>
        <MemoryRouter initialEntries={[initialPath]}>
          <AuthProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/dashboard" element={<div>Dashboard OK</div>} />
              <Route path="/ganancias" element={<div>Ganancias OK</div>} />
            </Routes>
          </AuthProvider>
        </MemoryRouter>
      </LocaleProvider>
    </ThemeProvider>,
  );
}

describe("LoginPage", () => {
  beforeEach(() => {
    markSetupComplete();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    clearAuthSession();
    sessionStorage.removeItem(POST_LOGIN_RETURN_KEY);
  });

  it("shows Habitare brand and login form", () => {
    renderLogin();
    expect(
      screen.getByRole("heading", { name: "Habitare" }),
    ).toBeInTheDocument();
    expect(screen.getByLabelText("Usuario")).toBeInTheDocument();
    expect(screen.getByLabelText("Contraseña")).toBeInTheDocument();
    expect(screen.getByLabelText("Mostrar contraseña")).toBeInTheDocument();
    expect(
      screen.queryByText("Al abrir Habitare siempre inicia aquí"),
    ).not.toBeInTheDocument();
    expect(screen.queryByText(/API local segura/)).not.toBeInTheDocument();
  });

  it("shows sleep-logout reason banner once", () => {
    setAuthReason(SLEEP_LOGOUT_MESSAGE);
    renderLogin();
    expect(screen.getByRole("alert")).toHaveTextContent(SLEEP_LOGOUT_MESSAGE);
  });

  it("toggles password visibility", async () => {
    const user = userEvent.setup();
    renderLogin();
    const pass = screen.getByLabelText("Contraseña");
    expect(pass).toHaveAttribute("type", "password");
    await user.click(screen.getByLabelText("Mostrar contraseña"));
    expect(pass).toHaveAttribute("type", "text");
  });

  it("shows error on invalid credentials", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: false,
        status: 401,
        json: async () => ({
          error: "UNAUTHORIZED",
          message: "Credenciales incorrectas",
        }),
        text: async () =>
          JSON.stringify({
            error: "UNAUTHORIZED",
            message: "Credenciales incorrectas",
          }),
      }),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.clear(screen.getByLabelText("Usuario"));
    await user.type(screen.getByLabelText("Usuario"), "admin");
    await user.type(screen.getByLabelText("Contraseña"), "bad");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Credenciales incorrectas",
    );
  });

  it("navigates to dashboard after successful login", async () => {
    const payload = {
      token: "jwt-token",
      user: {
        id: "1",
        username: "admin",
        displayName: "Mariel Moreta",
        email: null,
        role: "admin",
        permissions: [],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      }),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.clear(screen.getByLabelText("Contraseña"));
    await user.type(screen.getByLabelText("Contraseña"), "admin123");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByText("Dashboard OK")).toBeInTheDocument();
  });

  it("restores remembered path after sleep logout login", async () => {
    rememberPostLoginPath("/ganancias");
    const payload = {
      token: "jwt-token",
      user: {
        id: "1",
        username: "admin",
        displayName: "Mariel Moreta",
        email: null,
        role: "admin",
        permissions: ["pages.dashboard", "pages.ganancias"],
      },
    };
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => payload,
        text: async () => JSON.stringify(payload),
      }),
    );
    const user = userEvent.setup();
    renderLogin();
    await user.clear(screen.getByLabelText("Contraseña"));
    await user.type(screen.getByLabelText("Contraseña"), "admin123");
    await user.click(screen.getByRole("button", { name: "Iniciar sesión" }));
    expect(await screen.findByText("Ganancias OK")).toBeInTheDocument();
  });
});
