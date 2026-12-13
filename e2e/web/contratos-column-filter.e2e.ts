import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Contratos · column filter", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Contratos");
    await loginAsAdmin(page);
    await goTo(page, "/contratos");
    await expect(
      page.getByRole("heading", { name: "Manejo de contratos" }),
    ).toBeVisible();
  });

  test("positivo: filtro embudo de estado en columna Contrato", async ({
    page,
  }) => {
    await allure.story("ColumnChoiceFilter estado");
    await allure.severity("critical");

    await expect(
      page.getByRole("combobox", { name: "Estado de contrato" }),
    ).toHaveCount(0);

    const funnel = page.getByTestId("contracts-status-filter");
    await expect(funnel).toBeVisible();
    await funnel.click();
    await expect(
      page.getByTestId("contracts-status-filter-menu"),
    ).toBeVisible();
    await page.getByTestId("contracts-status-filter-opt-without").click();
    await expect(funnel).toHaveAttribute("aria-expanded", "false");
    await expect(page.getByTestId("contracts-results")).toContainText(
      /de 4|4 visible|Sin contrato/i,
    );
  });

  test("positivo: columnas permiten ordenar", async ({ page }) => {
    await allure.story("Sort contratos");
    await allure.severity("normal");

    const expirySort = page.getByRole("button", { name: "Vence. Ordenar" });
    await expect(expirySort).toBeVisible();
    await expirySort.click();
    await expect(expirySort).toHaveAttribute("aria-pressed", "true");
  });
});
