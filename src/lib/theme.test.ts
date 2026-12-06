import { describe, expect, it } from "vitest";
import {
  applyThemeToDocument,
  persistTheme,
  readStoredTheme,
  resolveTheme,
  THEME_STORAGE_KEY,
} from "./theme";

describe("resolveTheme", () => {
  it("prefers stored theme over query", () => {
    expect(resolveTheme("light", "dark")).toBe("light");
    expect(resolveTheme("dark", "light")).toBe("dark");
  });

  it("uses query when storage is empty", () => {
    expect(resolveTheme(null, "dark")).toBe("dark");
  });

  it("defaults to light", () => {
    expect(resolveTheme(null, null)).toBe("light");
    expect(resolveTheme("purple", "blue")).toBe("light");
  });
});

describe("theme storage helpers", () => {
  it("reads and persists theme", () => {
    const store = new Map<string, string>();
    const storage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => {
        store.set(k, v);
      },
    };

    expect(readStoredTheme(storage)).toBeNull();
    persistTheme("dark", storage);
    expect(store.get(THEME_STORAGE_KEY)).toBe("dark");
    expect(readStoredTheme(storage)).toBe("dark");
  });

  it("applies data-theme on document root", () => {
    const root = document.createElement("html");
    applyThemeToDocument("dark", root);
    expect(root.getAttribute("data-theme")).toBe("dark");
  });
});
