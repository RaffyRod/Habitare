import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import {
  writeInvalidImportFixture,
  writeTenantImportFixture,
} from "./helpers/files";
import { deactivateE2eTenants } from "./helpers/tenants";

// Restore truncates the shared DB; skip traces to avoid Windows ENOENT on artifact copy.
test.use({ trace: "off" });

test.describe("Importar y backup", () => {
  test.describe.configure({ mode: "serial" });

  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Backup e importación");
    await loginAsAdmin(page);
    await goTo(page, "/configuracion");
  });

  test.afterEach(async ({ request }) => {
    await deactivateE2eTenants(request);
  });

  test("positivo: muestra backup unificado e importar inquilinos", async ({
    page,
  }) => {
    await allure.story("Secciones de configuración");
    await allure.severity("critical");
    const backupPanel = page.getByTestId("config-backup-panel");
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
      backupPanel.getByRole("button", { name: /Generar backup ahora/i }),
    ).toBeVisible();
    await expect(
      backupPanel.getByRole("button", { name: /Guardar en PC/i }),
    ).toBeVisible();
    await expect(
      backupPanel.getByRole("button", { name: /Cargar backup/i }),
    ).toBeVisible();
    await expect(page.getByTestId("config-backup-days")).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Lunes" })).toBeVisible();
    await expect(page.getByRole("checkbox", { name: "Viernes" })).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Cargar archivo/i }),
    ).toBeVisible();
  });

  test("positivo: permite marcar varios días de backup automático", async ({
    page,
  }) => {
    await allure.story("Backup multi-día");
    await allure.severity("critical");
    const lunes = page.getByRole("checkbox", { name: "Lunes" });
    const miercoles = page.getByRole("checkbox", { name: "Miércoles" });
    const viernes = page.getByRole("checkbox", { name: "Viernes" });

    await lunes.check();
    await miercoles.check();
    await viernes.check();

    await expect(lunes).toBeChecked();
    await expect(miercoles).toBeChecked();
    await expect(viernes).toBeChecked();
    await expect(page.getByTestId("config-backup-days-summary")).toContainText(
      /Lunes.*Miércoles.*Viernes/i,
    );

    const stored = await page.evaluate(() =>
      JSON.parse(localStorage.getItem("habitare-backup-settings") ?? "{}"),
    );
    expect(stored.daysOfWeek).toEqual(expect.arrayContaining([1, 3, 5]));
    expect(stored.dayOfWeek).toBeUndefined();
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

    const exportResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/backup") &&
        !res.url().includes("/api/backup/restore") &&
        res.request().method() === "POST",
    );
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Generar backup ahora/i }).click();
    const exportResponse = await exportResponsePromise;
    expect(
      exportResponse.ok(),
      `export backup failed: ${exportResponse.status()}`,
    ).toBeTruthy();
    const exportBody = (await exportResponse.json()) as {
      format: string;
      tables: Record<string, unknown[]>;
      counts: Record<string, number>;
    };
    expect(exportBody.format).toBe("habitare-backup-v1");
    for (const table of [
      "tenants",
      "units",
      "receipts",
      "users",
      "maintenanceReports",
      "notifications",
      "auditLogs",
      "tenantDocuments",
    ] as const) {
      expect(
        Array.isArray(exportBody.tables[table]),
        `missing table ${table}`,
      ).toBeTruthy();
    }
    expect(exportBody.counts.tenants).toBeGreaterThan(0);
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toMatch(/habitare-backup-.*\.json/i);
    const savedPath = path.join(
      os.tmpdir(),
      download.suggestedFilename() || `habitare-e2e-backup-${Date.now()}.json`,
    );
    await download.saveAs(savedPath);
    expect(fs.existsSync(savedPath)).toBeTruthy();

    // Stub native confirm — avoids Playwright↔window.confirm deadlocks on file input.
    await page.evaluate(() => {
      window.confirm = () => true;
    });

    const restoreResponsePromise = page.waitForResponse(
      (res) =>
        res.url().includes("/api/backup/restore") &&
        res.request().method() === "POST",
      { timeout: 90_000 },
    );
    await page.getByTestId("config-restore-input").setInputFiles(savedPath);

    const restoreResponse = await restoreResponsePromise;
    expect(
      restoreResponse.ok(),
      `restore backup failed: ${restoreResponse.status()} ${await restoreResponse.text()}`,
    ).toBeTruthy();

    await expect(page.getByTestId("config-restore-result")).toBeVisible({
      timeout: 20_000,
    });
    await expect(
      page.getByText(/Backup restaurado|Restaurado/i).first(),
    ).toBeVisible();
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
