import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import {
  expectedDefaultPeriod,
  monthTitleLabel,
  periodControlLabel,
  seedBillingMode,
  selectBillingModeInConfig,
} from "./helpers/billing";

test.describe("Mes de cobro (billing period)", () => {
  test("positivo: default next_month abre Dashboard en mes anterior", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Default next_month");
    await allure.severity("critical");

    await seedBillingMode(page, "next_month");
    await loginAsAdmin(page);

    const expected = expectedDefaultPeriod("next_month");
    const periodLabel = periodControlLabel(expected.year, expected.month, "es");
    const monthName = monthTitleLabel(expected.year, expected.month, "es");

    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      periodLabel,
    );
    await expect(page.getByTestId("dashboard-collected-title")).toHaveText(
      `Cobrado (${monthName})`,
    );
    await expect(
      page.getByTestId("dashboard-pending-collect-title"),
    ).toHaveText(`Falta por cobrar (${monthName})`);
  });

  test("positivo: same_month abre Dashboard en mes calendario", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("same_month");
    await allure.severity("critical");

    await seedBillingMode(page, "same_month");
    await loginAsAdmin(page);

    const expected = expectedDefaultPeriod("same_month");
    const periodLabel = periodControlLabel(expected.year, expected.month, "es");
    const monthName = monthTitleLabel(expected.year, expected.month, "es");

    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      periodLabel,
    );
    await expect(page.getByTestId("dashboard-collected-title")).toHaveText(
      `Cobrado (${monthName})`,
    );
    await expect(
      page.getByTestId("dashboard-pending-collect-title"),
    ).toHaveText(`Falta por cobrar (${monthName})`);
  });

  test("positivo: Config muestra ambas opciones y preview anti-tonto", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Config UI");
    await allure.severity("critical");

    await seedBillingMode(page, "next_month");
    await loginAsAdmin(page);
    await goTo(page, "/configuracion");

    const panel = page.getByTestId("config-billing-panel");
    await expect(panel).toBeVisible();
    await expect(page.getByTestId("billing-mode-same-month")).toBeVisible();
    await expect(page.getByTestId("billing-mode-next-month")).toBeVisible();
    await expect(page.getByTestId("billing-mode-next-month")).toHaveAttribute(
      "aria-checked",
      "true",
    );

    const next = expectedDefaultPeriod("next_month");
    const nextLabel = new Date(next.year, next.month - 1, 1).toLocaleDateString(
      "es-DO",
      { month: "long", year: "numeric" },
    );
    await expect(page.getByTestId("billing-mode-preview")).toContainText(
      nextLabel,
    );

    await page.getByTestId("billing-mode-same-month").click();
    await expect(page.getByTestId("billing-mode-same-month")).toHaveAttribute(
      "aria-checked",
      "true",
    );
    const same = expectedDefaultPeriod("same_month");
    const sameLabel = new Date(same.year, same.month - 1, 1).toLocaleDateString(
      "es-DO",
      { month: "long", year: "numeric" },
    );
    await expect(page.getByTestId("billing-mode-preview")).toContainText(
      sameLabel,
    );
    await expect(page.getByText("Mes de cobro actualizado")).toBeVisible();
  });

  test("positivo: cambiar a same_month en Config actualiza Dashboard", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Config → Dashboard");
    await allure.severity("critical");

    await seedBillingMode(page, "next_month");
    await loginAsAdmin(page);

    const next = expectedDefaultPeriod("next_month");
    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      periodControlLabel(next.year, next.month, "es"),
    );

    await selectBillingModeInConfig(page, "same_month");
    await goTo(page, "/dashboard");

    const same = expectedDefaultPeriod("same_month");
    const sameLabel = periodControlLabel(same.year, same.month, "es");
    const monthName = monthTitleLabel(same.year, same.month, "es");
    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      sameLabel,
    );
    await expect(page.getByTestId("dashboard-collected-title")).toHaveText(
      `Cobrado (${monthName})`,
    );
  });

  test("positivo: cambiar a next_month en Config vuelve al mes anterior", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Config same → next");
    await allure.severity("critical");

    await seedBillingMode(page, "same_month");
    await loginAsAdmin(page);
    await selectBillingModeInConfig(page, "next_month");
    await goTo(page, "/dashboard");

    const next = expectedDefaultPeriod("next_month");
    const periodLabel = periodControlLabel(next.year, next.month, "es");
    const monthName = monthTitleLabel(next.year, next.month, "es");
    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      periodLabel,
    );
    await expect(
      page.getByTestId("dashboard-pending-collect-title"),
    ).toHaveText(`Falta por cobrar (${monthName})`);
  });

  test("positivo: títulos siguen el periodo manual del selector", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Selector manual");
    await allure.severity("normal");

    await seedBillingMode(page, "next_month");
    await loginAsAdmin(page);

    const now = new Date();
    const calendarMonth = now.getMonth() + 1;
    const calendarYear = now.getFullYear();
    const calendarLabel = periodControlLabel(calendarYear, calendarMonth, "es");
    const calendarMonthName = monthTitleLabel(
      calendarYear,
      calendarMonth,
      "es",
    );

    await page.getByTestId("dashboard-period-label").click();

    const monthShort = calendarMonthName.slice(0, 3);
    const monthBtn = page.getByRole("button", {
      name: new RegExp(`^${monthShort}`, "i"),
    });
    await expect(monthBtn.first()).toBeVisible();
    await monthBtn.first().click();
    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      calendarLabel,
    );
    await expect(page.getByTestId("dashboard-collected-title")).toHaveText(
      `Cobrado (${calendarMonthName})`,
    );
  });

  test("negativo: mode inválido en localStorage cae a next_month", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Fallback inválido");
    await allure.severity("normal");

    await page.addInitScript(() => {
      window.localStorage.setItem(
        "habitare-billing-collection-mode",
        "not-a-real-mode",
      );
    });
    await loginAsAdmin(page);

    const expected = expectedDefaultPeriod("next_month");
    const periodLabel = periodControlLabel(expected.year, expected.month, "es");
    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      periodLabel,
    );
  });

  test("negativo: títulos no dicen Cobrado (mes) genérico", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("Copy anti-genérico");
    await allure.severity("normal");

    await seedBillingMode(page, "next_month");
    await loginAsAdmin(page);

    await expect(page.getByTestId("dashboard-collected-title")).not.toHaveText(
      /Cobrado \(mes\)/i,
    );
    await expect(
      page.getByTestId("dashboard-pending-collect-title"),
    ).not.toHaveText(/^Falta por cobrar$/);
  });

  test("negativo: same_month no muestra el mes anterior por defecto", async ({
    page,
  }) => {
    await allure.epic("Habitare");
    await allure.feature("Mes de cobro");
    await allure.story("same_month no usa mes previo");
    await allure.severity("critical");

    await seedBillingMode(page, "same_month");
    await loginAsAdmin(page);

    const same = expectedDefaultPeriod("same_month");
    const next = expectedDefaultPeriod("next_month");
    const sameLabel = periodControlLabel(same.year, same.month, "es");
    const nextLabel = periodControlLabel(next.year, next.month, "es");

    await expect(page.getByTestId("dashboard-period-label")).toHaveText(
      sameLabel,
    );

    if (sameLabel !== nextLabel) {
      await expect(page.getByTestId("dashboard-period-label")).not.toHaveText(
        nextLabel,
      );
    }
  });
});
