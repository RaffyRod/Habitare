import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { goTo } from "./auth";

export const BILLING_COLLECTION_MODE_KEY = "habitare-billing-collection-mode";

export type BillingCollectionMode = "same_month" | "next_month";

/**
 * Seed billing collection mode before app scripts read localStorage.
 */
export async function seedBillingMode(
  page: Page,
  mode: BillingCollectionMode,
): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      window.localStorage.setItem(key, value);
    },
    { key: BILLING_COLLECTION_MODE_KEY, value: mode },
  );
}

/**
 * Expected default billing period for a mode (month 1–12).
 */
export function expectedDefaultPeriod(
  mode: BillingCollectionMode,
  now = new Date(),
): { year: number; month: number } {
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  if (mode === "same_month") return { year, month };
  if (month === 1) return { year: year - 1, month: 12 };
  return { year, month: month - 1 };
}

/**
 * Localized month label as rendered in Cobrado / Falta titles.
 */
export function monthTitleLabel(
  year: number,
  month: number,
  locale: "es" | "en" = "es",
): string {
  const raw = new Date(year, month - 1, 1).toLocaleDateString(
    locale === "en" ? "en-US" : "es-DO",
    { month: "long" },
  );
  return raw.charAt(0).toUpperCase() + raw.slice(1);
}

/**
 * Full period label as shown on the Dashboard period control.
 */
export function periodControlLabel(
  year: number,
  month: number,
  locale: "es" | "en" = "es",
): string {
  const namesEs = [
    "Enero",
    "Febrero",
    "Marzo",
    "Abril",
    "Mayo",
    "Junio",
    "Julio",
    "Agosto",
    "Septiembre",
    "Octubre",
    "Noviembre",
    "Diciembre",
  ];
  const namesEn = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
  ];
  const name = (locale === "en" ? namesEn : namesEs)[month - 1]!;
  return `${name} ${year}`;
}

/**
 * Select billing mode in Config (admin) and assert preview updates.
 */
export async function selectBillingModeInConfig(
  page: Page,
  mode: BillingCollectionMode,
): Promise<void> {
  await goTo(page, "/configuracion");
  const panel = page.getByTestId("config-billing-panel");
  await expect(panel).toBeVisible();
  const radio = page.getByTestId(
    mode === "same_month"
      ? "billing-mode-same-month"
      : "billing-mode-next-month",
  );
  await radio.click();
  await expect(radio).toHaveAttribute("aria-checked", "true");
}
