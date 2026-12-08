export type AppLocale = "es" | "en";

export const LOCALE_STORAGE_KEY = "habitare-locale";
export const DEFAULT_LOCALE: AppLocale = "es";

export function isAppLocale(
  value: string | null | undefined,
): value is AppLocale {
  return value === "es" || value === "en";
}

export function readStoredLocale(): AppLocale | null {
  if (typeof localStorage === "undefined") return null;
  const raw = localStorage.getItem(LOCALE_STORAGE_KEY);
  return isAppLocale(raw) ? raw : null;
}

export function persistLocale(locale: AppLocale): void {
  localStorage.setItem(LOCALE_STORAGE_KEY, locale);
}

export function resolveLocale(stored: AppLocale | null): AppLocale {
  return stored ?? DEFAULT_LOCALE;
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
