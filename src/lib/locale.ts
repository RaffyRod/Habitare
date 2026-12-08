export type AppLocale = "es" | "en";

export const LOCALE_STORAGE_KEY = "habitare-locale";
export const INSTALL_LOCALE_FILE = "install-locale.txt";
export const DEFAULT_LOCALE: AppLocale = "es";

export function isAppLocale(
  value: string | null | undefined,
): value is AppLocale {
  return value === "es" || value === "en";
}

/**
 * Parses installer-written locale file contents (`es` / `en`).
 */
export function parseInstallLocaleContent(
  raw: string | null | undefined,
): AppLocale | null {
  if (!raw) return null;
  const value = raw.trim().toLowerCase();
  return isAppLocale(value) ? value : null;
}

export function readStoredLocale(): AppLocale | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
  return isAppLocale(raw) ? raw : null;
}

export function persistLocale(locale: AppLocale): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
}

export function resolveLocale(
  stored: AppLocale | null,
  installLocale: AppLocale | null = null,
): AppLocale {
  return stored ?? installLocale ?? DEFAULT_LOCALE;
}

/**
 * Loads locale chosen during Windows install when localStorage is empty.
 */
export async function readInstallLocale(): Promise<AppLocale | null> {
  if (typeof window === "undefined" || !window.habitare?.getInstallLocale) {
    return null;
  }
  const result = await window.habitare.getInstallLocale();
  return parseInstallLocaleContent(result?.locale ?? null);
}

export function applyLocaleToDocument(locale: AppLocale): void {
  document.documentElement.lang = locale;
}

/** Replace `{name}` placeholders in a message. */
export function formatMessage(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template;
  return template.replace(/\{(\w+)\}/g, (_, key: string) =>
    vars[key] === undefined ? `{${key}}` : String(vars[key]),
  );
}
