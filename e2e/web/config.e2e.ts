import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";

test.describe("Configuración", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Configuración");
    await loginAsAdmin(page);
    await goTo(page, "/configuracion");
  });

  test("positivo: muestra importación, restore y branding", async ({
    page,
  }) => {
    await allure.story("Secciones principales");
    await allure.severity("critical");
    await expect(page.getByTestId("config-backup-panel")).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Backup de la base de datos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Restaurar backup completo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Importar inquilinos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Cargar archivo/i }),
    ).toBeVisible();
  });

  test("positivo: admin ve gestión de usuarios", async ({ page }) => {
    await allure.story("Usuarios");
    await allure.severity("critical");
    await expect(
      page.getByRole("heading", { name: "Usuarios y permisos" }).first(),
    ).toBeVisible();
  });
});

test.describe("Dashboard", () => {
  test("positivo: dashboard carga métricas tras login", async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Dashboard");
    await allure.story("Carga inicial");
    await allure.severity("critical");
    await loginAsAdmin(page);
    await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();
    await expect(
      page.getByText(/Inquilinos|Recibos|Cobrado/i).first(),
    ).toBeVisible();
    const collected = page.getByTestId("dashboard-collected-month");
    await expect(collected).toBeVisible();
    await expect(collected).not.toHaveText("…");
    await expect(collected).not.toHaveText("RD$162k");
    await expect(collected).toHaveText(/^(—|RD\$)/);
    await expect(page.getByTestId("dashboard-collected-card")).toBeVisible();
    await expect(page.getByTestId("dashboard-stat-tenants")).toContainText(
      /\d+/,
    );
    await expect(page.getByTestId("dashboard-stat-receipts")).toContainText(
      /\d+/,
    );
  });

  test("negativo: /dashboard sin auth vuelve a login", async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Dashboard");
    await allure.story("Sin sesión");
    await allure.severity("critical");
    await page.goto("/dashboard");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
  });

  test("negativo: /configuracion sin auth vuelve a login", async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Configuración");
    await allure.story("Guard de sesión");
    await allure.severity("critical");
    await page.goto("/configuracion");
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();
  });
});
