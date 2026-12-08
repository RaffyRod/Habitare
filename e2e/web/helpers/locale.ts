import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { translate, type MessageKey } from "../../../src/i18n/messages";
import type { AppLocale } from "../../../src/lib/locale";
import { LOCALE_STORAGE_KEY } from "../../../src/lib/locale";
import { openAccountMenu } from "./auth";

export type LocaleCopy = {
  locale: AppLocale;
  t: (key: MessageKey, vars?: Record<string, string | number>) => string;
};

/**
 * Builds a translate helper bound to one locale (source of truth: messages.ts).
 */
export function copyFor(locale: AppLocale): LocaleCopy {
  return {
    locale,
    t: (key, vars) => translate(locale, key, vars),
  };
}

/**
 * Seeds locale before first paint so Login / AppShell start in that language.
 */
export async function seedLocale(page: Page, locale: AppLocale): Promise<void> {
  await page.addInitScript(
    ([key, value]) => {
      localStorage.setItem(key, value);
    },
    [LOCALE_STORAGE_KEY, locale] as const,
  );
}

/**
 * Switches language from Configuración appearance toggles (persists in localStorage).
 */
export async function switchLanguageInConfig(
  page: Page,
  locale: AppLocale,
  copy: LocaleCopy,
): Promise<void> {
  await goToLocalized(page, "/configuracion", copy, "account");
  await expect(
    page.getByRole("heading", { name: copy.t("config.title") }),
  ).toBeVisible();
  const nextCopy = copyFor(locale);
  const label =
    locale === "en"
      ? nextCopy.t("config.languageEn")
      : nextCopy.t("config.languageEs");
  await page
    .getByRole("group", { name: copy.t("config.languageGroup") })
    .getByRole("button", { name: label })
    .click();
  await expect(page.getByRole("button", { name: label })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
}

export type ScreenExpectation = {
  path: AppPath | "/usuarios" | "/perfil";
  headingKey: MessageKey;
  /** Primary action labels (button or link). */
  actionKeys?: MessageKey[];
  /** Tab labels (role=tab). */
  tabKeys?: MessageKey[];
  /** Table column headers (exact or accessible name). */
  columnKeys?: MessageKey[];
  /** Extra visible text keys (labels, pills). */
  textKeys?: MessageKey[];
  via?: "nav" | "account" | "profile";
};

/**
 * Screens covered by locale e2e: headings, key buttons and table chrome.
 */
export function screenMatrix(copy: LocaleCopy): ScreenExpectation[] {
  return [
    {
      path: "/dashboard",
      headingKey: "pages.dashboard.title",
      actionKeys: ["pages.dashboard.viewHistory", "pages.dashboard.newReceipt"],
      textKeys: ["pages.dashboard.statTenants", "pages.dashboard.statReceipts"],
      via: "nav",
    },
    {
      path: "/inquilinos",
      headingKey: "pages.tenants.title",
      actionKeys: ["pages.tenants.new", "pages.tenants.import"],
      via: "nav",
    },
    {
      path: "/contratos",
      headingKey: "pages.contracts.title",
      via: "nav",
    },
    {
      path: "/recibo",
      headingKey: "pages.receipt.title",
      via: "nav",
    },
    {
      path: "/notificaciones",
      headingKey: "pages.notifications.title",
      via: "nav",
    },
    {
      path: "/historial",
      headingKey: "pages.history.title",
      via: "nav",
    },
    {
      path: "/pagos",
      headingKey: "pages.payments.title",
      via: "nav",
    },
    {
      path: "/mantenimientos",
      headingKey: "pages.investment.title",
      via: "nav",
    },
    {
      path: "/ganancias",
      headingKey: "pages.earnings.title",
      tabKeys: ["pages.earnings.month", "pages.earnings.year"],
      via: "account",
    },
    {
      path: "/acciones",
      headingKey: "audit.title",
      columnKeys: [
        "audit.colDate",
        "audit.colUser",
        "audit.colAction",
        "audit.colDetail",
      ],
      actionKeys: ["audit.prev", "audit.next"],
      textKeys: ["audit.adminOnly", "audit.today"],
      via: "account",
    },
    {
      path: "/configuracion",
      headingKey: "config.title",
      actionKeys: ["common.save", "config.themeLight", "config.themeDark"],
      textKeys: [
        "config.languageTitle",
        "config.landlordTitle",
        "config.appearance",
      ],
      via: "account",
    },
    {
      path: "/usuarios",
      headingKey: "users.title",
      actionKeys: ["users.new"],
      columnKeys: [
        "users.colName",
        "users.colUser",
        "users.colRole",
        "users.colPages",
        "users.colStatus",
      ],
      via: "account",
    },
    {
      path: "/perfil",
      headingKey: "pages.profile.title",
      via: "profile",
    },
  ];
}

/**
 * Navigates to a screen using locale-aware nav / account labels.
 */
export async function goToLocalized(
  page: Page,
  path: ScreenExpectation["path"],
  copy: LocaleCopy,
  via: ScreenExpectation["via"] = "nav",
): Promise<void> {
  if (via === "profile") {
    await openAccountMenu(page);
    await page.getByRole("menuitem", { name: copy.t("nav.profile") }).click();
  } else if (via === "account") {
    await openAccountMenu(page);
    const menuKey =
      path === "/ganancias"
        ? "nav.ganancias"
        : path === "/acciones"
          ? "nav.audit"
          : path === "/configuracion"
            ? "nav.config"
            : path === "/usuarios"
              ? "nav.users"
              : "nav.config";
    await page.getByRole("menuitem", { name: copy.t(menuKey) }).click();
  } else {
    const shortKey = navShortKey(path);
    await page
      .getByRole("navigation", { name: copy.t("nav.sections") })
      .getByRole("link", { name: copy.t(shortKey), exact: true })
      .click();
  }
  await expect(page).toHaveURL(
    new RegExp(`${path.replace("/", "\\/")}(\\?|$)`),
  );
}

function navShortKey(path: string): MessageKey {
  const map: Record<string, MessageKey> = {
    "/dashboard": "nav.dashboardShort",
    "/inquilinos": "nav.tenantsShort",
    "/contratos": "nav.contractsShort",
    "/recibo": "nav.receipts_newShort",
    "/notificaciones": "nav.notificationsShort",
    "/historial": "nav.receipts_historyShort",
    "/pagos": "nav.paymentsShort",
    "/mantenimientos": "nav.maintenanceShort",
  };
  const key = map[path];
  if (!key) throw new Error(`No nav short key for ${path}`);
  return key;
}

/**
 * Asserts heading, buttons, columns and text for one localized screen.
 */
export async function expectScreenCopy(
  page: Page,
  screen: ScreenExpectation,
  copy: LocaleCopy,
): Promise<void> {
  await expect(
    page.getByRole("heading", { name: copy.t(screen.headingKey) }).first(),
  ).toBeVisible();

  for (const key of screen.actionKeys ?? []) {
    const label = copy.t(key);
    const action = page
      .getByRole("button", { name: label })
      .or(page.getByRole("link", { name: label }));
    await expect(action.first()).toBeVisible();
  }

  for (const key of screen.tabKeys ?? []) {
    await expect(
      page.getByRole("tab", { name: copy.t(key) }).first(),
    ).toBeVisible();
  }

  for (const key of screen.columnKeys ?? []) {
    await expect(
      page.getByRole("columnheader", { name: copy.t(key) }).first(),
    ).toBeVisible();
  }

  for (const key of screen.textKeys ?? []) {
    await expect(
      page.getByText(copy.t(key), { exact: true }).first(),
    ).toBeVisible();
  }
}
