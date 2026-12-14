import { expect, test } from "./fixtures";

/**
 * Opens the avatar account menu and navigates to Mi perfil.
 */
async function openProfile(page: import("@playwright/test").Page) {
  await page.getByRole("button", { name: /Cuenta/i }).click();
  await page.getByRole("menuitem", { name: "Mi perfil" }).click();
}

test.describe("Habitare packaged app", () => {
  test("arranca y muestra la pantalla de login", async ({ habitare }) => {
    const { page, capture } = habitare;

    await expect(page.getByRole("heading", { name: "Habitare" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Usuario" })).toBeVisible();
    await expect(page.locator("#pass")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();

    const pageErrors = capture.errors.filter((e) => e.source === "pageerror");
    expect(pageErrors).toEqual([]);
  });

  test("rechaza credenciales inválidas", async ({ habitare }) => {
    const { page } = habitare;

    await page.getByRole("textbox", { name: "Usuario" }).fill("admin");
    await page.locator("#pass").fill("clave-incorrecta");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Habitare" })).toBeVisible();
  });

  test("admin inicia sesión y abre perfil e importación", async ({
    habitare,
  }) => {
    const { page, capture } = habitare;

    await page.getByRole("textbox", { name: "Usuario" }).fill("admin");
    await page.locator("#pass").fill("admin123");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();

    await openProfile(page);
    await expect(
      page.getByRole("heading", { name: "Mi perfil" }),
    ).toBeVisible();
    await expect(page.getByLabel("Usuario (login)")).toBeEditable();
    await expect(page.getByLabel("Nombre completo")).toBeVisible();

    await page.getByRole("button", { name: /Cuenta/i }).click();
    await page.getByRole("menuitem", { name: "Configuración" }).click();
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
      page
        .getByRole("button", { name: /Cargar archivo|Cargar backup/i })
        .first(),
    ).toBeVisible();

    capture.flushSummary("post-login-errors.json");
    const fatal = capture.errors.filter((e) =>
      /EADDRINUSE|initdb|no pudo iniciar/i.test(e.message),
    );
    expect(fatal).toEqual([]);
  });

  test("admin puede guardar el nombre completo del perfil", async ({
    habitare,
  }) => {
    const { page } = habitare;

    await page.getByRole("textbox", { name: "Usuario" }).fill("admin");
    await page.locator("#pass").fill("admin123");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(page.getByRole("heading", { name: "Tablero" })).toBeVisible();

    await openProfile(page);
    const displayName = page.locator("#pf-name");
    const nextName = `Mariel E2E ${Date.now().toString().slice(-4)}`;
    await displayName.click();
    await displayName.fill(nextName);
    await expect(displayName).toHaveValue(nextName);
    await page.getByRole("button", { name: "Guardar perfil" }).click();

    await expect(page.getByText(/Perfil guardado|actualizados/i)).toBeVisible();
    await expect(displayName).toHaveValue(nextName);
  });
});
