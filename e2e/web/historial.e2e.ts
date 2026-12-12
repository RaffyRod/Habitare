import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Historial", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Historial");
    await loginAsAdmin(page);
    await goTo(page, "/historial");
    await expect(
      page.getByRole("heading", { name: "Historial" }),
    ).toBeVisible();
  });

  test("positivo: segmented muestra Recibos / Notificaciones / Todos", async ({
    page,
  }) => {
    await allure.story("Segmented documentos");
    await allure.severity("critical");

    const tabs = page.getByRole("tablist", { name: "Tipo de documento" });
    await expect(tabs.getByRole("tab", { name: "Recibos" })).toBeVisible();
    await expect(
      tabs.getByRole("tab", { name: "Notificaciones" }),
    ).toBeVisible();
    await expect(tabs.getByRole("tab", { name: "Todos" })).toBeVisible();
    await expect(
      page.getByRole("link", { name: "Nuevo recibo" }),
    ).toBeVisible();
  });

  test("positivo: cambia a Notificaciones y actualiza CTA", async ({
    page,
  }) => {
    await allure.story("Vista notificaciones");
    await allure.severity("critical");

    await page
      .getByRole("tablist", { name: "Tipo de documento" })
      .getByRole("tab", { name: "Notificaciones" })
      .click();

    await expect(
      page.getByRole("link", { name: "Nueva notificación" }),
    ).toBeVisible();
    await expect(page.getByRole("searchbox", { name: "Buscar" })).toBeVisible();
    await expect(
      page.getByText(/notificaciones visibles|No hay documentos/i).first(),
    ).toBeVisible();
  });

  test("positivo: columnas Inquilino y Detalle permiten ordenar", async ({
    page,
  }) => {
    await allure.story("Orden tabla");
    await allure.severity("normal");

    const tenantSort = page.getByRole("button", {
      name: "Inquilino. Ordenar",
    });
    const amountSort = page.getByRole("button", { name: "Monto. Ordenar" });
    await expect(tenantSort).toBeVisible();
    await expect(amountSort).toBeVisible();
    await expect(tenantSort).toHaveAttribute("aria-pressed", "true");
    await amountSort.click();
    await expect(amountSort).toHaveAttribute("aria-pressed", "true");
    await expect(tenantSort).toHaveAttribute("aria-pressed", "false");
  });

  test("positivo: tabla tiene paginación compartida", async ({ page }) => {
    await allure.story("Paginación");
    await allure.severity("normal");

    await expect(page.getByTestId("historial-pagination")).toBeVisible();
    await expect(page.getByTestId("historial-results")).toBeVisible();
    await expect(page.getByTestId("historial-prev")).toBeVisible();
    await expect(page.getByTestId("historial-next")).toBeVisible();
  });

  test("positivo: tipo y estado usan filtro embudo en columnas", async ({
    page,
  }) => {
    await allure.story("Column filters");
    await allure.severity("critical");

    const typeFilter = page.getByTestId("historial-type-filter");
    const statusFilter = page.getByTestId("historial-status-filter");
    await expect(typeFilter).toBeVisible();
    await expect(statusFilter).toBeVisible();
    await typeFilter.click();
    await expect(page.getByTestId("historial-type-filter-menu")).toBeVisible();
    await page.getByTestId("historial-type-filter-opt-deposito").click();
    await expect(page.getByText("Depósito").first()).toBeVisible();
    await statusFilter.click();
    await page.getByTestId("historial-status-filter-opt-pagado").click();
    await expect(
      page.getByRole("heading", { name: "Historial" }),
    ).toBeVisible();
  });

  test("positivo: buscar por texto no rompe la página", async ({ page }) => {
    await allure.story("Búsqueda");
    await allure.severity("normal");
    await page.getByRole("searchbox", { name: "Buscar" }).fill("Frank");
    await expect(
      page.getByRole("heading", { name: "Historial" }),
    ).toBeVisible();
  });

  test("negativo: búsqueda sin resultados mantiene UI usable", async ({
    page,
  }) => {
    await allure.story("Búsqueda vacía");
    await allure.severity("normal");
    await page
      .getByRole("searchbox", { name: "Buscar" })
      .fill("zzz-no-existe-e2e-999");
    await expect(
      page.getByRole("heading", { name: "Historial" }),
    ).toBeVisible();
    await expect(
      page.getByRole("searchbox", { name: "Buscar" }),
    ).toBeEditable();
  });
});
