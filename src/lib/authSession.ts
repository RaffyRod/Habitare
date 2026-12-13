import type { AuthUser, UserRole } from "./auth";

export const AUTH_SESSION_KEY = "habitare-auth-session";

type StoredAuthSession = {
  token: string;
  user: AuthUser;
};

const ROLES: readonly UserRole[] = [
  "super_admin",
  "admin",
  "subadmin",
  "operator",
];

function asRole(value: unknown): UserRole {
  return ROLES.includes(value as UserRole) ? (value as UserRole) : "operator";
}

/**
 * Read persisted auth session.
 * Deliberate: sessionStorage (not HttpOnly cookie) so the JWT clears when the
 * tab closes and is not shared across tabs. Same-origin XSS can still read it;
 * Electron/local desktop risk is lower than a multi-tenant web SaaS.
 */
export function readAuthSession(): StoredAuthSession | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
  if (!raw) return null;
  let parsed: Partial<StoredAuthSession>;
  try {
    parsed = JSON.parse(raw) as Partial<StoredAuthSession>;
  } catch {
    return null;
  }
  if (
    typeof parsed.token !== "string" ||
    !parsed.token ||
    !parsed.user ||
    typeof parsed.user !== "object" ||
    typeof parsed.user.id !== "string" ||
    typeof parsed.user.username !== "string"
  ) {
    return null;
  }
  return {
    token: parsed.token,
    user: {
      id: parsed.user.id,
      username: parsed.user.username,
      displayName: String(parsed.user.displayName ?? parsed.user.username),
      email: parsed.user.email ?? null,
      role: asRole(parsed.user.role),
      permissions: Array.isArray(parsed.user.permissions)
        ? parsed.user.permissions
        : [],
    },
  };
}

/**
 * Persist auth session for reload / deep-link survival within the tab.
 */
export function writeAuthSession(user: AuthUser, token: string): void {
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({ token, user }));
}

/** Clear persisted auth session. */
export function clearAuthSession(): void {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}
