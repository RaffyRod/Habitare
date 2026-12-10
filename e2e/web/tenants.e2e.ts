import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import { deactivateE2eTenants } from "./helpers/tenants";

test.describe("Inquilinos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Inquilinos");
    await loginAsAdmin(page);
    await goTo(page, "/inquilinos");
    await expect(
      page.getByRole("heading", { name: "Inquilinos" }),
    ).toBeVisible();
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: lista inquilinos y abre formulario nuevo", async ({
    page,
  }) => {
    await allure.story("Alta visible");
    await allure.severity("critical");
    await expect(
      page.getByRole("button", { name: /Nuevo inquilino/i }),
    ).toBeVisible();
    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const dialog = page.getByRole("dialog");
    await expect(
      dialog.getByRole("heading", { name: "Nuevo inquilino" }),
    ).toBeVisible();
    await expect(dialog.getByLabel("Nombre completo")).toBeVisible();
    await expect(dialog.getByLabel("Apartamento")).toBeVisible();
  });

  test("positivo: crea inquilino único de prueba", async ({ page }) => {
    await allure.story("Crear inquilino");
    await allure.severity("critical");
    const stamp = Date.now().toString().slice(-6);
    const apt = `E${stamp.slice(-3)}`;
    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Sección").selectOption("E");
    await dialog.getByLabel("Apartamento").fill(apt);
    await dialog.getByLabel("Nombre completo").fill(`E2E Tenant ${stamp}`);
    await dialog.getByLabel(/Monto alquiler/i).fill("8500");
    await dialog.getByLabel(/Día de pago/i).fill("5");
    await dialog.getByRole("button", { name: /Guardar inquilino/i }).click();
    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Inquilino|nombre/i));
    if (await search.first().isVisible()) {
      await search.first().fill(`E2E Tenant ${stamp}`);
    }
    await expect(
      page.getByRole("cell", { name: `E2E Tenant ${stamp}` }),
    ).toBeVisible();
  });

  test("positivo: crea inquilino con inicio de alquiler futuro", async ({
    page,
  }) => {
    await allure.story("Fecha de efectividad");
    await allure.severity("critical");
    const stamp = Date.now().toString().slice(-6);
    const apt = `S${stamp.slice(-3)}`;
    const nextMonth = new Date();
    nextMonth.setMonth(nextMonth.getMonth() + 1);
    const startIso = nextMonth.toISOString().slice(0, 10);
    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Sección").selectOption("E");
    await dialog.getByLabel("Apartamento").fill(apt);
    await dialog.getByLabel("Nombre completo").fill(`E2E Start ${stamp}`);
    await dialog.getByLabel(/Monto alquiler/i).fill("9500");
    await dialog.getByLabel(/Día de pago/i).fill("5");
    await dialog.getByLabel(/Inicio de alquiler/i).fill(startIso);
    await dialog.getByRole("button", { name: /Guardar inquilino/i }).click();
    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Inquilino|nombre/i));
    if (await search.first().isVisible()) {
      await search.first().fill(`E2E Start ${stamp}`);
    }
    await expect(
      page.getByRole("cell", { name: `E2E Start ${stamp}` }),
    ).toBeVisible();
  });

  test("positivo: crea inquilino con recurrencia anual", async ({ page }) => {
    await allure.story("Recurrencia anual");
    await allure.severity("critical");
    const stamp = Date.now().toString().slice(-6);
    const apt = `A${stamp.slice(-3)}`;
    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Sección").selectOption("E");
    await dialog.getByLabel("Apartamento").fill(apt);
    await dialog.getByLabel("Nombre completo").fill(`E2E Annual ${stamp}`);
    await dialog.getByLabel(/Monto alquiler/i).fill("120000");
    await dialog.getByLabel(/Día de pago/i).fill("10");
    await dialog.getByLabel(/Recurrencia/i).selectOption("annual");
    await expect(dialog.getByLabel(/Mes de cobro anual/i)).toBeVisible();
    await dialog.getByLabel(/Mes de cobro anual/i).selectOption("6");
    await dialog.getByRole("button", { name: /Guardar inquilino/i }).click();
    const search = page
      .getByRole("searchbox")
      .or(page.getByPlaceholder(/Buscar|Inquilino|nombre/i));
    if (await search.first().isVisible()) {
      await search.first().fill(`E2E Annual ${stamp}`);
    }
    await expect(
      page.getByRole("cell", { name: `E2E Annual ${stamp}` }),
    ).toBeVisible();
    await expect(page.getByText(/^Anual$/i).first()).toBeVisible();
  });

  test("negativo: no guarda sin nombre completo", async ({ page }) => {
    await allure.story("Validación formulario");
    await allure.severity("normal");
    await page.getByRole("button", { name: /Nuevo inquilino/i }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByLabel("Sección").selectOption("E");
    await dialog.getByLabel("Apartamento").fill("ZZ9");
    await dialog.getByLabel(/Monto alquiler/i).fill("1000");
    await dialog.getByLabel(/Día de pago/i).fill("5");
    await dialog.getByRole("button", { name: /Guardar inquilino/i }).click();
    await expect(
      dialog.getByRole("heading", { name: "Nuevo inquilino" }),
    ).toBeVisible();
  });
});
