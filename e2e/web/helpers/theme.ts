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

    const blend = (
      top: { r: number; g: number; b: number; a: number },
      bottom: { r: number; g: number; b: number; a: number },
    ) => {
      const a = top.a + bottom.a * (1 - top.a);
      if (a <= 0) return { r: 0, g: 0, b: 0, a: 0 };
      return {
        r: (top.r * top.a + bottom.r * bottom.a * (1 - top.a)) / a,
        g: (top.g * top.a + bottom.g * bottom.a * (1 - top.a)) / a,
        b: (top.b * top.a + bottom.b * bottom.a * (1 - top.a)) / a,
        a,
      };
    };

    const fg = parse(getComputedStyle(el).color);
    const layers: { r: number; g: number; b: number; a: number }[] = [];
    let node: HTMLElement | null = el as HTMLElement;
    while (node) {
      const cand = parse(getComputedStyle(node).backgroundColor);
      if (cand.a > 0.01) layers.push(cand);
      if (cand.a >= 0.99) break;
      node = node.parentElement;
    }
    let bg = fallback;
    for (let i = layers.length - 1; i >= 0; i -= 1) {
      bg = blend(layers[i]!, bg);
    }

    const L1 = lum(fg.r, fg.g, fg.b);
    const L2 = lum(bg.r, bg.g, bg.b);
    const lighter = Math.max(L1, L2);
    const darker = Math.min(L1, L2);
    const ratio = (lighter + 0.05) / (darker + 0.05);
    return {
      ratio,
      fg: `rgb(${fg.r},${fg.g},${fg.b})`,
      bg: `rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})`,
      theme,
    };
  });
  expect(
    result.ratio,
    `contrast ${result.ratio.toFixed(2)} below ${minRatio} (fg=${result.fg} bg=${result.bg} theme=${result.theme})`,
  ).toBeGreaterThanOrEqual(minRatio);
}
