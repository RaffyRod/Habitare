/**
 * Path (+ query) to open after the next successful login — e.g. resume after
 * sleep logout. sessionStorage so it survives forced logout in the same tab.
 */
export const POST_LOGIN_RETURN_KEY = "habitare-post-login-return";

const BLOCKED = new Set(["/", "/login", "/setup"]);

/**
 * Strip query/hash for permission checks against route tables.
 */
export function pathForAccessCheck(fullPath: string): string {
  const noHash = fullPath.split("#")[0] ?? fullPath;
  const q = noHash.indexOf("?");
  return q >= 0 ? noHash.slice(0, q) : noHash;
}

/**
 * Whether a stored return path is a real in-app screen (not login/setup).
 */
export function isRestorableAppPath(fullPath: string): boolean {
  const base = pathForAccessCheck(fullPath.trim());
  if (!base.startsWith("/")) return false;
  if (BLOCKED.has(base)) return false;
  return true;
}

/** Remember where the user was before a forced logout. */
export function rememberPostLoginPath(fullPath: string): void {
  if (typeof sessionStorage === "undefined") return;
  const trimmed = fullPath.trim();
  if (!isRestorableAppPath(trimmed)) return;
  sessionStorage.setItem(POST_LOGIN_RETURN_KEY, trimmed);
}

/** One-shot consume of the remembered path (or null). */
export function consumePostLoginPath(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const raw = sessionStorage.getItem(POST_LOGIN_RETURN_KEY);
  if (raw) sessionStorage.removeItem(POST_LOGIN_RETURN_KEY);
  if (!raw || !isRestorableAppPath(raw)) return null;
  return raw;
}
