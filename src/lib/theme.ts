export type Theme = "light" | "dark";

export const THEME_STORAGE_KEY = "habitare-theme";

/** Resolve theme: stored preference wins, then query, else light. */
export function resolveTheme(
  stored: string | null,
  query: string | null,
): Theme {
  if (stored === "dark" || stored === "light") return stored;
  if (query === "dark" || query === "light") return query;
  return "light";
}

export function readStoredTheme(
  storage: Pick<Storage, "getItem"> = localStorage,
): string | null {
  return storage.getItem(THEME_STORAGE_KEY);
}

export function persistTheme(
  theme: Theme,
  storage: Pick<Storage, "setItem"> = localStorage,
): void {
  storage.setItem(THEME_STORAGE_KEY, theme);
}

export function applyThemeToDocument(
  theme: Theme,
  root: HTMLElement = document.documentElement,
): void {
  root.setAttribute("data-theme", theme);
}
