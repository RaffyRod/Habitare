import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import { copyFor } from "./helpers/locale";

const copy = copyFor("es");

test.describe("Recibos · depósito en garantía", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Recibos depósito");
    await loginAsAdmin(page);
    await goTo(page, "/recibo");
  });

  test("positivo: clase Depósito muestra cantidad e inputs dinámicos", async ({
    page,
  }) => {
    await allure.story("UI depósito dinámica");
    await allure.severity("blocker");

    await page
      .getByRole("group", { name: copy.t("pages.receipt.depositClassLabel") })
      .getByRole("button", {
        name: copy.t("pages.receipt.depositClassDeposito"),
      })
      .click();

    await expect(
      page.getByRole("heading", {
        name: copy.t("pages.receipt.depositTitleSingular"),
      }),
    ).toBeVisible();

    const count = page.getByLabel(copy.t("pages.receipt.depositCount"));
    await expect(count).toBeVisible();
    await count.fill("2");
    await expect(
      page.getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 1 })),
    ).toBeVisible();
    await expect(
      page.getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 2 })),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", {
        name: copy.t("pages.receipt.depositTitlePlural"),
      }),
    ).toBeVisible();

    await count.fill("1");
    await expect(
      page.getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 1 })),
    ).toBeVisible();
    await expect(
      page.getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 2 })),
    ).toHaveCount(0);
    await expect(
      page.getByRole("heading", {
        name: copy.t("pages.receipt.depositTitleSingular"),
      }),
    ).toBeVisible();
  });

  test("positivo: guarda recibo de depósito y aparece en Historial", async ({
    page,
  }) => {
    await allure.story("Guardar depósito");
    await allure.severity("blocker");

    await page
      .getByRole("group", { name: copy.t("pages.receipt.depositClassLabel") })
      .getByRole("button", {
        name: copy.t("pages.receipt.depositClassDeposito"),
      })
      .click();

    const tenantSelect = page.getByLabel(
      new RegExp(copy.t("pages.receipt.searchTenant"), "i"),
    );
    await expect(tenantSelect).toBeVisible();
    const frankValue = await tenantSelect
      .locator("option", { hasText: /Frank Encarnacion/i })
      .first()
      .getAttribute("value");
    expect(frankValue).toBeTruthy();
    await tenantSelect.selectOption(frankValue!);

    await page.getByLabel(copy.t("pages.receipt.depositCount")).fill("2");
    await page
      .getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 1 }))
      .fill("10000");
    await page
      .getByLabel(copy.t("pages.receipt.depositValueLabel", { n: 2 }))
      .fill("10000");
    await page
      .getByLabel(copy.t("pages.receipt.depositReceivedFrom"))
      .fill("Frank Encarnacion Pérez");
    await page
      .getByLabel(copy.t("pages.receipt.depositDeliveredTo"))
      .fill("Mariel Moreta");

    await page
      .getByRole("button", { name: copy.t("pages.receipt.save") })
      .click();
    await expect(page).toHaveURL(/receiptId=/);

    await goTo(page, "/historial");
    await page
      .getByRole("tab", { name: copy.t("pages.history.tabReceipts") })
      .click();
    await page.getByTestId("historial-type-filter").click();
    await page.getByTestId("historial-type-filter-opt-deposito").click();
    await expect(
      page
        .getByRole("cell", { name: copy.t("pages.history.typeDeposit") })
        .first(),
    ).toBeVisible();
  });
});
