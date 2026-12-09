import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

const REMINDER_START_HOUR_KEY = "habitare-collection-reminder-hour";

test.describe("Tray de cobro", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Recordatorio de cobro");
    await loginAsAdmin(page);
    await page.evaluate(
      (key) => localStorage.removeItem(key),
      REMINDER_START_HOUR_KEY,
    );
    await goTo(page, "/configuracion");
  });

  test("positivo: preview muestra tray B y Luego abre elegir hora", async ({
    page,
  }) => {
    await allure.story("Preview tray + snooze");
    await allure.severity("critical");

    await page
      .getByRole("button", { name: "Probar aviso de cobro + sonido" })
      .click();

    const tray = page.getByTestId("collection-tray");
    await expect(tray).toBeVisible();
    await expect(tray.getByText("Cobrar hoy")).toBeVisible();
    await expect(
      tray.getByRole("button", { name: "Generar recibo" }),
    ).toBeVisible();
    await expect(tray.getByRole("button", { name: "Luego" })).toBeVisible();

    await tray.getByRole("button", { name: "Luego" }).click();

    const sheet = page.getByTestId("collection-snooze-sheet");
    await expect(sheet).toBeVisible();
    await expect(
      sheet.getByRole("heading", { name: "¿Cuándo te recuerdo?" }),
    ).toBeVisible();
    await expect(
      sheet.getByRole("button", { name: /En 2 horas/i }),
    ).toBeVisible();
    await expect(sheet.getByRole("button", { name: "Listo" })).toBeVisible();

    await sheet.getByRole("button", { name: "Listo" }).click();
    await expect(tray).toHaveCount(0);
    await expect(sheet).toHaveCount(0);
  });

  test("positivo: Generar recibo desde tray abre Recibo", async ({ page }) => {
    await allure.story("Generar recibo desde tray");
    await allure.severity("critical");

    await page
      .getByRole("button", { name: "Probar aviso de cobro + sonido" })
      .click();

    const tray = page.getByTestId("collection-tray");
    await expect(tray).toBeVisible();
    await tray.getByRole("button", { name: "Generar recibo" }).click();

    await expect(page).toHaveURL(/\/recibo\?tenantId=/);
    await expect(tray).toHaveCount(0);
  });

  test("positivo: Cancelar en snooze deja el tray visible", async ({
    page,
  }) => {
    await allure.story("Cancelar snooze");
    await allure.severity("normal");

    await page
      .getByRole("button", { name: "Probar aviso de cobro + sonido" })
      .click();

    const tray = page.getByTestId("collection-tray");
    await expect(tray).toBeVisible();
    await tray.getByRole("button", { name: "Luego" }).click();

    const sheet = page.getByTestId("collection-snooze-sheet");
    await expect(sheet).toBeVisible();
    await sheet.getByRole("button", { name: "Cancelar" }).click();

    await expect(sheet).toHaveCount(0);
    await expect(tray).toBeVisible();
  });

  test("positivo: hora de inicio por defecto es 8:00 AM", async ({ page }) => {
    await allure.story("Hora de inicio default 8 AM");
    await allure.severity("critical");

    const hourSelect = page.getByLabel("Hora de inicio");
    await expect(hourSelect).toBeVisible();
    await expect(hourSelect).toHaveValue("8");

    await goTo(page, "/dashboard");
    await expect(
      page.getByRole("heading", {
        name: /Cobros de hoy · recordatorio .*8:00/i,
      }),
    ).toBeVisible();
  });

  test("positivo: admin cambia hora de inicio y el Dashboard la refleja", async ({
    page,
  }) => {
    await allure.story("Hora de inicio configurable");
    await allure.severity("critical");

    const hourSelect = page.getByLabel("Hora de inicio");
    await hourSelect.selectOption("9");
    await expect(hourSelect).toHaveValue("9");
    await expect
      .poll(async () =>
        page.evaluate(
          (key) => localStorage.getItem(key),
          REMINDER_START_HOUR_KEY,
        ),
      )
      .toBe("9");

    await goTo(page, "/dashboard");
    await expect(
      page.getByRole("heading", {
        name: /Cobros de hoy · recordatorio .*9:00/i,
      }),
    ).toBeVisible();

    await goTo(page, "/configuracion");
    await expect(page.getByLabel("Hora de inicio")).toHaveValue("9");
  });
});
