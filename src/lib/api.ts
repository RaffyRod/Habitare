/** Base URL for the Habitare API (no trailing slash). */
export function resolveApiBaseUrl(): string {
  if (typeof window !== "undefined") {
    const fromElectron = window.habitare?.apiUrl?.trim();
    if (fromElectron) return fromElectron.replace(/\/$/, "");
  }
  const fromEnv = import.meta.env.VITE_API_URL?.trim();
  if (fromEnv) return fromEnv.replace(/\/$/, "");
  return "http://127.0.0.1:8787";
}

function resolveApiUrl(): string {
  return resolveApiBaseUrl();
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly details?: Record<string, unknown>;

  constructor(
    status: number,
    code: string,
    message: string,
    details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.code = code;
    this.details = details;
  }
}

type RequestOptions = {
  method?: string;
  body?: unknown;
  token?: string | null;
};

/** Browser event when an authenticated API call gets 401. */
export const UNAUTHORIZED_EVENT = "habitare:unauthorized";

const AUTH_REASON_KEY = "habitare-auth-reason";

let unauthorizedNotified = false;

/**
 * Allow a fresh unauthorized notice after a successful login.
 */
export function resetUnauthorizedGate(): void {
  unauthorizedNotified = false;
}

/**
 * Reason shown once on the login screen after a forced logout.
 */
export function consumeAuthReason(): string | null {
  if (typeof sessionStorage === "undefined") return null;
  const reason = sessionStorage.getItem(AUTH_REASON_KEY);
  if (reason) sessionStorage.removeItem(AUTH_REASON_KEY);
  return reason;
}

/** Persist a one-shot login banner (sleep logout, expired session, …). */
export function setAuthReason(message: string): void {
  if (typeof sessionStorage === "undefined") return;
  sessionStorage.setItem(AUTH_REASON_KEY, message);
}

function notifyUnauthorized(message: string): void {
  if (typeof window === "undefined") return;
  if (unauthorizedNotified) return;
  unauthorizedNotified = true;
  setAuthReason(message);
  window.dispatchEvent(
    new CustomEvent(UNAUTHORIZED_EVENT, { detail: { message } }),
  );
}

export async function apiRequest<T>(
  path: string,
  options: RequestOptions = {},
): Promise<T> {
  const headers: Record<string, string> = {
    Accept: "application/json",
  };
  if (options.body !== undefined) {
    headers["Content-Type"] = "application/json";
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(`${resolveApiUrl()}${path}`, {
    method: options.method ?? "GET",
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      message?: string;
      details?: Record<string, unknown>;
    } | null;
    const code = payload?.error ?? "HTTP_ERROR";
    const message = payload?.message ?? "Error de red";
    if (
      response.status === 401 &&
      options.token &&
      path !== "/api/auth/login"
    ) {
      notifyUnauthorized(message);
    }
    throw new ApiError(response.status, code, message, payload?.details);
  }

  if (response.status === 204) {
    return undefined as T;
  }
  const text = await response.text();
  if (!text) return undefined as T;
  return JSON.parse(text) as T;
}

/**
 * Authenticated binary download (expediente preview / download).
 */
export async function apiRequestBlob(
  path: string,
  token: string,
): Promise<{ blob: Blob; mimeType: string }> {
  const response = await fetch(`${resolveApiUrl()}${path}`, {
    method: "GET",
    headers: {
      Accept: "*/*",
      Authorization: `Bearer ${token}`,
    },
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as {
      error?: string;
      message?: string;
    } | null;
    const message = payload?.message ?? "Error de red";
    if (response.status === 401) {
      notifyUnauthorized(message);
    }
    throw new ApiError(
      response.status,
      payload?.error ?? "HTTP_ERROR",
      message,
    );
  }
  const mimeType =
    response.headers.get("content-type")?.split(";")[0]?.trim() ||
    "application/octet-stream";
  return { blob: await response.blob(), mimeType };
}
