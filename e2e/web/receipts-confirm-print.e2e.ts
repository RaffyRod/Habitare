import { expect, test, type Page } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import { copyFor } from "./helpers/locale";
import { deactivateE2eTenants } from "./helpers/tenants";

const copy = copyFor("es");

/**
 * Stubs Habitare print so confirm → print never opens a system/iframe dialog.
 */
async function stubWindowPrint(page: Page): Promise<void> {
  await page.addInitScript(() => {
    window.print = () => undefined;
    window.habitare = {
      ...(window.habitare ?? { platform: "e2e" }),
      printHtml: async () => ({ ok: true, previewed: true }),
    };
  });
}

/**
 * Opens the mensualidad confirm-print dialog from Recibo.
 */
async function openConfirmModal(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: copy.t("pages.receipt.print") })
    .click();
  await expect(
    page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    }),
  ).toBeVisible();
}

test.describe("Recibos · verificación antes de imprimir", () => {
  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Recibos confirmación cobro");
    await stubWindowPrint(page);
    await loginAsAdmin(page);
    await goTo(page, "/recibo");
  });

  test("positivo: Imprimir en mensualidad abre verificación del cobro", async ({
    page,
  }) => {
    await allure.story("Abrir modal");
    await allure.severity("blocker");

    await openConfirmModal(page);
    await expect(
      page.getByRole("button", {
        name: copy.t("pages.receipt.confirmSavePrint"),
      }),
    ).toBeDisabled();
    await expect(
      page.getByText(copy.t("pages.receipt.confirmHintPick")),
    ).toBeVisible();
  });

  test("positivo: Completo exige checkbox antes de guardar e imprimir", async ({
    page,
  }) => {
    await allure.story("Completo con confirmación");
    await allure.severity("blocker");

    await openConfirmModal(page);
    const dialog = page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    });
    await dialog
      .getByRole("button", {
        name: copy.t("pages.receipt.confirmStatusComplete"),
      })
      .click();

    const savePrint = dialog.getByRole("button", {
      name: copy.t("pages.receipt.confirmSavePrint"),
    });
    await expect(savePrint).toBeDisabled();
    await expect(
      dialog.getByText(copy.t("pages.receipt.confirmHintPaidCheck")),
    ).toBeVisible();

    await dialog
      .getByRole("checkbox", {
        name: copy.t("pages.receipt.confirmPaidCheck"),
      })
      .check();
    await expect(savePrint).toBeEnabled();
    await expect(
      dialog.getByText(copy.t("pages.receipt.confirmHintPaidReady")),
    ).toBeVisible();
  });

  test("positivo: Parcial calcula pendiente y valida monto", async ({
    page,
  }) => {
    await allure.story("Parcial con abono");
    await allure.severity("critical");

    await openConfirmModal(page);
    const dialog = page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    });
    await dialog
      .getByRole("button", {
        name: copy.t("pages.receipt.confirmStatusPartial"),
      })
      .click();

    const amount = dialog.getByLabel(
      copy.t("pages.receipt.confirmPartialAmount"),
    );
    await expect(amount).toBeVisible();
    // Abono must be < total (seed tenants can be RD$1,000); avoid "cubre el total".
    await amount.fill("100");
    await expect(dialog.getByText(/Quedan/i)).toBeVisible();

    const savePrint = dialog.getByRole("button", {
      name: copy.t("pages.receipt.confirmSavePrint"),
    });
    await expect(savePrint).toBeEnabled();

    await amount.fill("0");
    await expect(savePrint).toBeDisabled();
    await expect(
      dialog.getByText(copy.t("pages.receipt.confirmHintPartialInvalid")),
    ).toBeVisible();
  });

  test("positivo: Pendiente habilita guardar e imprimir", async ({ page }) => {
    await allure.story("Pendiente");
    await allure.severity("critical");

    await openConfirmModal(page);
    const dialog = page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    });
    await dialog
      .getByRole("button", {
        name: copy.t("pages.receipt.confirmStatusPending"),
      })
      .click();

    await expect(
      dialog.getByLabel(copy.t("pages.receipt.confirmDueDate")),
    ).toBeVisible();
    await expect(
      dialog.getByRole("button", {
        name: copy.t("pages.receipt.confirmSavePrint"),
      }),
    ).toBeEnabled();
  });

  test("positivo: Cancelar cierra el modal sin imprimir", async ({ page }) => {
    await allure.story("Cancelar modal");
    await allure.severity("normal");

    await openConfirmModal(page);
    const dialog = page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    });
    await dialog.getByRole("button", { name: copy.t("common.cancel") }).click();
    await expect(dialog).toHaveCount(0);
  });

  test("positivo: depósito imprime sin modal de verificación", async ({
    page,
  }) => {
    await allure.story("Depósito sin gate");
    await allure.severity("critical");

    await page
      .getByRole("group", { name: copy.t("pages.receipt.depositClassLabel") })
      .getByRole("button", {
        name: copy.t("pages.receipt.depositClassDeposito"),
      })
      .click();

    await page
      .getByRole("button", { name: copy.t("pages.receipt.print") })
      .click();
    await expect(
      page.getByRole("dialog", {
        name: copy.t("pages.receipt.confirmTitle"),
      }),
    ).toHaveCount(0);
  });

  test("positivo: Completo guarda recibo como pagado e imprime", async ({
    page,
    request,
  }) => {
    await allure.story("Guardar e imprimir completo");
    await allure.severity("blocker");

    const stamp = Date.now().toString().slice(-6);
    const login = await request.post("http://127.0.0.1:8787/api/auth/login", {
      data: { username: "admin", password: "admin123" },
    });
    expect(login.ok()).toBeTruthy();
    const { token } = (await login.json()) as { token: string };
    const created = await request.post("http://127.0.0.1:8787/api/tenants", {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        section: "E",
        apartment: `C${stamp.slice(-3)}`,
        fullName: `E2E Confirm ${stamp}`,
        phone: null,
        rentAmount: 10000,
        paymentDay: 5,
        contractExpiresOn: null,
      },
    });
    expect(created.ok()).toBeTruthy();
    const tenant = (await created.json()) as {
      id: string;
      fullName: string;
      apartment: string;
    };

    await goTo(page, "/historial");
    await goTo(page, "/recibo");
    const tenantSelect = page.getByLabel(
      new RegExp(copy.t("pages.receipt.searchTenant"), "i"),
    );
    await expect(tenantSelect).toBeVisible();
    await expect(
      tenantSelect.locator(`option[value="${tenant.id}"]`),
    ).toHaveCount(1);
    await tenantSelect.selectOption(tenant.id);

    await openConfirmModal(page);
    const dialog = page.getByRole("dialog", {
      name: copy.t("pages.receipt.confirmTitle"),
    });
    await dialog
      .getByRole("button", {
        name: copy.t("pages.receipt.confirmStatusComplete"),
      })
      .click();
    await dialog
      .getByRole("checkbox", {
        name: new RegExp(copy.t("pages.receipt.confirmPaidCheck"), "i"),
      })
      .check();
    await dialog
      .getByRole("button", {
        name: copy.t("pages.receipt.confirmSavePrint"),
      })
      .click();

    await expect(dialog).toHaveCount(0, { timeout: 30_000 });
    await expect(page).toHaveURL(/receiptId=/);
    await expect(page.getByLabel(copy.t("common.status"))).toHaveValue(
      "Pagado",
    );
    await expect(
      page.getByRole("button", { name: copy.t("pages.receipt.saved") }),
    ).toBeVisible();
  });
});
