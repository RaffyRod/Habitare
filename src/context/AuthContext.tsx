import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import {
  apiRequest,
  ApiError,
  resetUnauthorizedGate,
  setAuthReason,
  UNAUTHORIZED_EVENT,
} from "../lib/api";
import {
  canManageConfig,
  canPrintReceipts,
  type AuthUser,
  type UserRole,
} from "../lib/auth";
import {
  clearAuthSession,
  readAuthSession,
  writeAuthSession,
} from "../lib/authSession";
import type { PermissionKey } from "../lib/permissions";
import { rememberPostLoginPath } from "../lib/postLoginReturn";
import {
  SLEEP_LOGOUT_MESSAGE,
  startSleepLogoutWatcher,
} from "../lib/sessionSleep";

type LoginResult = { ok: true; user: AuthUser } | { ok: false; error: string };

type AuthContextValue = {
  user: AuthUser | null;
  token: string | null;
  login: (username: string, password: string) => Promise<LoginResult>;
  logout: () => void;
  setUser: (user: AuthUser) => void;
  setSession: (user: AuthUser, token: string) => void;
  canPrint: boolean;
  canConfig: boolean;
};

const AuthContext = createContext<AuthContextValue | null>(null);

type ApiUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  permissions?: PermissionKey[];
};

type LoginResponse = {
  token: string;
  user: ApiUser;
};

function toAuthUser(user: ApiUser): AuthUser {
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email ?? null,
    role: user.role,
    permissions: user.permissions ?? [],
  };
}

function initialSession(): { user: AuthUser | null; token: string | null } {
  const stored = readAuthSession();
  if (!stored) return { user: null, token: null };
  return { user: stored.user, token: stored.token };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const boot = initialSession();
  const [user, setUserState] = useState<AuthUser | null>(boot.user);
  const [token, setToken] = useState<string | null>(boot.token);
  const location = useLocation();
  const locationRef = useRef(location);
  locationRef.current = location;

  const rememberCurrentPath = useCallback(() => {
    const { pathname, search } = locationRef.current;
    rememberPostLoginPath(`${pathname}${search}`);
  }, []);

  const logout = useCallback(() => {
    clearAuthSession();
    setUserState(null);
    setToken(null);
  }, []);

  useEffect(() => {
    const onUnauthorized = () => {
      rememberCurrentPath();
      clearAuthSession();
      setUserState(null);
      setToken(null);
    };
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => {
      window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    };
  }, [rememberCurrentPath]);

  /**
   * Log out after PC sleep/hibernate (Page Lifecycle resume + clock-gap
   * fallback). See sessionSleep.ts for thresholds / false-positive rules.
   */
  useEffect(() => {
    if (!token) return;

    const watcher = startSleepLogoutWatcher(() => {
      rememberCurrentPath();
      setAuthReason(SLEEP_LOGOUT_MESSAGE);
      clearAuthSession();
      setUserState(null);
      setToken(null);
    });

    return () => {
      watcher.dispose();
    };
  }, [token, rememberCurrentPath]);

  const setUser = useCallback((next: AuthUser) => {
    setUserState(next);
    setToken((prev) => {
      if (prev) writeAuthSession(next, prev);
      return prev;
    });
  }, []);

  const setSession = useCallback((next: AuthUser, nextToken: string) => {
    resetUnauthorizedGate();
    writeAuthSession(next, nextToken);
    setUserState(next);
    setToken(nextToken);
  }, []);

  const login = useCallback(async (username: string, password: string) => {
    try {
      const session = await apiRequest<LoginResponse>("/api/auth/login", {
        method: "POST",
        body: { username, password },
      });
      const nextUser = toAuthUser(session.user);
      resetUnauthorizedGate();
      writeAuthSession(nextUser, session.token);
      setToken(session.token);
      setUserState(nextUser);
      return { ok: true as const, user: nextUser };
    } catch (error) {
      if (error instanceof ApiError) {
        return { ok: false as const, error: error.message };
      }
      return {
        ok: false as const,
        error: "No se pudo conectar con el servidor",
      };
    }
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      login,
      logout,
      setUser,
      setSession,
      canPrint: canPrintReceipts(user),
      canConfig: canManageConfig(user),
    }),
    [user, token, login, logout, setUser, setSession],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
