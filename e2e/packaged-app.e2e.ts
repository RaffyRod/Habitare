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
    await expect(page.getByLabel("Usuario")).toBeVisible();
    await expect(page.getByLabel("Contraseña")).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Iniciar sesión" }),
    ).toBeVisible();

    const pageErrors = capture.errors.filter((e) => e.source === "pageerror");
    expect(pageErrors).toEqual([]);
  });

  test("rechaza credenciales inválidas", async ({ habitare }) => {
    const { page } = habitare;

    await page.getByLabel("Usuario").fill("admin");
    await page.getByLabel("Contraseña").fill("clave-incorrecta");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(page.getByRole("alert")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Habitare" })).toBeVisible();
  });

  test("admin inicia sesión y abre perfil e importación", async ({
    habitare,
  }) => {
    const { page, capture } = habitare;

    await page.getByLabel("Usuario").fill("admin");
    await page.getByLabel("Contraseña").fill("admin123");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();

    await expect(
      page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    await openProfile(page);
    await expect(
      page.getByRole("heading", { name: "Mi perfil" }),
    ).toBeVisible();
    await expect(page.getByLabel("Usuario (login)")).toBeEditable();
    await expect(page.getByLabel("Nombre completo")).toBeVisible();

    await page.getByRole("button", { name: /Cuenta/i }).click();
    await page.getByRole("menuitem", { name: "Configuración" }).click();
    await expect(
      page.getByRole("heading", { name: "Importar base de datos" }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Cargar archivo/i }),
    ).toBeVisible();

    capture.flushSummary("post-login-errors.json");
    const fatal = capture.errors.filter((e) =>
      /EADDRINUSE|initdb|no pudo iniciar/i.test(e.message),
    );
    expect(fatal).toEqual([]);
  });

  test("admin puede guardar un nuevo nombre de usuario", async ({
    habitare,
  }) => {
    const { page } = habitare;

    await page.getByLabel("Usuario").fill("admin");
    await page.getByLabel("Contraseña").fill("admin123");
    await page.getByRole("button", { name: "Iniciar sesión" }).click();
    await expect(
      page.getByRole("heading", { name: "Dashboard" }),
    ).toBeVisible();

    await openProfile(page);
    const username = page.getByLabel("Usuario (login)");
    await username.fill("admin.e2e");
    await page.getByRole("button", { name: "Guardar perfil" }).click();

    await expect(page.getByText(/Perfil guardado|actualizados/i)).toBeVisible();
    await expect(username).toHaveValue("admin.e2e");
  });
});
