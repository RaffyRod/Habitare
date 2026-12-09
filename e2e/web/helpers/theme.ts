import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { goTo } from "./auth";

export type ThemeMode = "light" | "dark";

/**
 * Forces app theme via Configuración toggle and asserts data-theme.
 */
export async function setAppTheme(page: Page, theme: ThemeMode): Promise<void> {
  await goTo(page, "/configuracion");
  const label = theme === "dark" ? /Oscuro|Dark/i : /Claro|Light/i;
  await page.getByRole("button", { name: label }).click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", theme);
}

/**
 * Asserts text color vs own/ancestor background meets a minimum contrast ratio.
 * Falls back to theme page surface when ancestors only expose gradients/transparent.
 */
export async function expectReadableContrast(
  page: Page,
  locator: ReturnType<Page["locator"]>,
  minRatio = 4.5,
): Promise<void> {
  await expect(locator).toBeVisible();
  const result = await locator.evaluate((el) => {
    const parse = (
      css: string,
    ): { r: number; g: number; b: number; a: number } => {
      const m = css.match(
        /rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([0-9.]+))?\)/i,
      );
      if (!m) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: Number(m[1]),
        g: Number(m[2]),
        b: Number(m[3]),
        a: Number(m[4] ?? 1),
      };
    };
    const lum = (r: number, g: number, b: number) => {
      const toLin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
    };

    const theme =
      document.documentElement.getAttribute("data-theme") === "dark"
        ? "dark"
        : "light";
    const fallback =
      theme === "dark"
        ? { r: 16, g: 26, b: 22, a: 1 }
        : { r: 251, g: 248, b: 241, a: 1 };

    const fg = parse(getComputedStyle(el).color);
    let node: HTMLElement | null = el as HTMLElement;
    let bg = { r: 0, g: 0, b: 0, a: 0 };
    while (node) {
      const style = getComputedStyle(node);
      const cand = parse(style.backgroundColor);
      if (cand.a > 0.05) {
        bg = cand;
        break;
      }
      node = node.parentElement;
    }
    if (bg.a <= 0.05) bg = fallback;

    const L1 = lum(fg.r, fg.g, fg.b);
    const L2 = lum(bg.r, bg.g, bg.b);
    const lighter = Math.max(L1, L2);
    const darker = Math.min(L1, L2);
    const ratio = (lighter + 0.05) / (darker + 0.05);
    return {
      ratio,
      fg: `rgb(${fg.r},${fg.g},${fg.b})`,
      bg: `rgb(${bg.r},${bg.g},${bg.b})`,
      theme,
    };
  });
  expect(
    result.ratio,
    `contrast ${result.ratio.toFixed(2)} below ${minRatio} (fg=${result.fg} bg=${result.bg} theme=${result.theme})`,
  ).toBeGreaterThanOrEqual(minRatio);
}
