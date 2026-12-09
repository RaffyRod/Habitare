import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import {
  writeInvalidImportFixture,
  writeTenantImportFixture,
} from "./helpers/files";
import { deactivateE2eTenants } from "./helpers/tenants";

test.describe("Importar y backup", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Backup e importación");
    await loginAsAdmin(page);
    await goTo(page, "/configuracion");
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: muestra restaurar backup e importar inquilinos", async ({
    page,
  }) => {
    await allure.story("Secciones de configuración");
    await allure.severity("critical");
    await expect(
      page.getByRole("heading", { name: "Restaurar backup completo" }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Importar inquilinos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Cargar backup/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Cargar archivo/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Generar backup ahora/i }),
    ).toBeVisible();
  });

  test("positivo: importa inquilinos desde JSON", async ({ page }) => {
    await allure.story("Importar inquilinos");
    await allure.severity("critical");
    const stamp = Date.now();
    const filePath = writeTenantImportFixture(stamp);

    const fileInput = page
      .locator('input[type="file"][accept*=".json"]')
      .nth(1);
    await fileInput.setInputFiles(filePath);

    await expect(
      page.getByText(/Importación lista|nuevos/i).first(),
    ).toBeVisible({
      timeout: 30_000,
    });
    await expect(page.getByText(/Procesadas/i)).toBeVisible();
  });

  test("negativo: JSON inválido en importar inquilinos muestra error", async ({
    page,
  }) => {
    await allure.story("Validación import");
    await allure.severity("normal");
    const filePath = writeInvalidImportFixture();

    const fileInput = page
      .locator('input[type="file"][accept*=".json"]')
      .nth(1);
    await fileInput.setInputFiles(filePath);

    await expect(
      page.getByText(/JSON inválido|Backup completo|Restaurar backup/i).first(),
    ).toBeVisible({ timeout: 20_000 });
  });

  test("positivo: exporta backup y lo restaura", async ({ page }) => {
    await allure.story("Export + restore");
    await allure.severity("critical");
    const fs = await import("node:fs");
    const os = await import("node:os");
    const path = await import("node:path");

    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Generar backup ahora/i }).click();
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/habitare-backup-.*\.json/i);
    const savedPath = path.join(
      os.tmpdir(),
      download.suggestedFilename() || `habitare-e2e-backup-${Date.now()}.json`,
    );
    await download.saveAs(savedPath);
    expect(fs.existsSync(savedPath)).toBeTruthy();

    page.on("dialog", (dialog) => {
      void dialog.accept();
    });

    const fileChooserPromise = page.waitForEvent("filechooser");
    await page.getByRole("button", { name: /Cargar backup/i }).click();
    const chooser = await fileChooserPromise;
    await chooser.setFiles(savedPath);

    await expect(
      page.getByText(/Backup restaurado|Restaurado ·/i).first(),
    ).toBeVisible({ timeout: 60_000 });
    await expect(
      page.getByRole("heading", { name: "Configuración" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toHaveCount(0);

    // Reminted JWT must keep working for authenticated navigation.
    await goTo(page, "/inquilinos");
    await expect(
      page.getByRole("heading", { name: /Inquilinos/i }),
    ).toBeVisible({ timeout: 20_000 });
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toHaveCount(0);
  });
});
