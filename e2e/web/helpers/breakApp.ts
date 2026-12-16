import type { Page } from "@playwright/test";
import { expect } from "@playwright/test";
import type { AppPath } from "./auth";
import { goTo } from "./auth";
import { PATH_LANDMARK } from "./personas";
import { attackPersonalizadaUi } from "./personaAttacks";

/**
 * True when a locator is visible without throwing.
 */
async function visible(
  locator: import("@playwright/test").Locator,
): Promise<boolean> {
  return locator
    .first()
    .isVisible()
    .catch(() => false);
}

/**
 * Hostile but non-destructive actions a real user might try on each screen.
 * Asserts the page stays usable (no blank crash / redirect loop).
 */
export async function attackPathAsUser(
  page: Page,
  path: AppPath,
): Promise<void> {
  await goTo(page, path);
  await expect(page).toHaveURL(
    new RegExp(`${path.replace(/\//g, "\\/")}(\\?|$)`),
  );
  // Prefer main: mobile nav keeps section labels `hidden sm:block`.
  await expect(
    page.getByRole("main").getByText(PATH_LANDMARK[path]).first(),
  ).toBeVisible({
    timeout: 20_000,
  });

  const search = page
    .getByRole("searchbox")
    .or(page.getByPlaceholder(/Buscar|Search|Filtrar|Filter/i));
  if (await visible(search)) {
    const box = search.first();
    const editable = await box.isEditable().catch(() => false);
    if (editable) {
      await box.fill("zzz-no-match-e2e");
      await box.fill("a");
      await box.clear();
    }
  }

  // Spam Escape — open menus/dialogs must not trap the page.
  await page.keyboard.press("Escape");
  await page.keyboard.press("Escape");

  switch (path) {
    case "/dashboard":
      await attackDashboard(page);
      break;
    case "/inquilinos":
      await attackInquilinos(page);
      break;
    case "/contratos":
      await attackContratos(page);
      break;
    case "/recibo":
      await attackRecibo(page);
      break;
    case "/notificaciones":
      await attackNotificaciones(page);
      break;
    case "/notificaciones/mora":
      await attackMora(page);
      break;
    case "/historial":
      await attackHistorial(page);
      break;
    case "/pagos":
      await attackPagos(page);
      break;
    case "/mantenimientos":
      await attackMantenimientos(page);
      break;
    case "/ganancias":
      await attackGanancias(page);
      break;
    case "/configuracion":
      await attackConfig(page);
      break;
    case "/acciones":
      await attackAcciones(page);
      break;
    case "/personal":
      await attackPersonal(page);
      break;
    case "/usuarios":
      await attackUsuarios(page);
      break;
    case "/perfil":
      await attackPerfil(page);
      break;
    default:
      break;
  }
}

/**
 * F5 once at end of a persona sweep — session must survive.
 */
export async function reloadAndAssertLandmark(
  page: Page,
  path: AppPath,
): Promise<void> {
  await page.reload();
  await expect(
    page.getByRole("main").getByText(PATH_LANDMARK[path]).first(),
  ).toBeVisible({
    timeout: 20_000,
  });
}

async function attackDashboard(page: Page): Promise<void> {
  const period = page.getByTestId("dashboard-period-label");
  if (await visible(period)) {
    await period.click();
    await page.keyboard.press("Escape");
  }
  await expect(
    page
      .getByRole("main")
      .getByText(/Tablero|Dashboard|Hola,|Hello,/i)
      .first(),
  ).toBeVisible();
}

async function attackInquilinos(page: Page): Promise<void> {
  const add = page.getByRole("button", {
    name: /Nuevo|Agregar|Add|Registrar/i,
  });
  if (await visible(add)) {
    await expect(add.first()).toBeEnabled();
    await add.first().click();
    await page.keyboard.press("Escape");
  }
  const inactive = page.getByRole("button", {
    name: /Inactivos|Inactive|Bajas/i,
  });
  if (await visible(inactive)) {
    await inactive.first().click();
    await inactive.first().click();
  }
}

async function attackContratos(page: Page): Promise<void> {
  const table = page.getByRole("table").or(page.getByRole("row"));
  await expect(table.first()).toBeVisible();
}

async function attackRecibo(page: Page): Promise<void> {
  const tenant = page.locator("#r-tenant, #tenant, select").first();
  await expect(tenant).toBeVisible();
  if (
    await tenant.evaluate((el) => el.tagName === "SELECT").catch(() => false)
  ) {
    const options = await tenant.locator("option").count();
    if (options > 1) {
      await tenant.selectOption({ index: 1 });
      await tenant.selectOption({ index: 0 });
    }
  }
}

async function attackNotificaciones(page: Page): Promise<void> {
  await attackPersonalizadaUi(page);
}

async function attackMora(page: Page): Promise<void> {
  const pct = page.locator("#mora-pct");
  await expect(pct).toBeVisible();
  const periodMeta = page.getByTestId("mora-period-meta");
  await expect(periodMeta).toBeVisible();

  // Form row must not orphan an inline "Hoy" chip under Periodo de renta.
  const inlineHoy = periodMeta.getByRole("button", { name: /^Hoy$|^Today$/i });
  await expect(inlineHoy).toHaveCount(0);

  const cal = periodMeta.getByRole("button", {
    name: /Elegir periodo|Pick period|periodo|period/i,
  });
  if (await visible(cal)) {
    await cal.click();
    const dialog = page.getByRole("dialog");
    if (await visible(dialog)) {
      const hoyInPop = dialog.getByRole("button", { name: /^Hoy$|^Today$/i });
      if (await visible(hoyInPop)) {
        await hoyInPop.click();
      } else {
        await page.keyboard.press("Escape");
      }
    }
  }

  const filter = page.locator("select").first();
  if (await visible(filter)) {
    await filter.selectOption({ index: 0 });
  }
  const chip = page.getByRole("button", {
    name: /Emitida|Issued|Cobrada|Paid|Todas|All/i,
  });
  if (await visible(chip)) {
    await chip.first().click();
  }
}

async function attackHistorial(page: Page): Promise<void> {
  const notifsTab = page.getByRole("tab", {
    name: /Notificaciones|Notifications/i,
  });
  if (await visible(notifsTab)) {
    await notifsTab.first().click();
  }
  const typeFilter = page.getByRole("combobox", { name: /^Tipo$|^Type$/i });
  if (await visible(typeFilter)) {
    await typeFilter.selectOption("personalizada").catch(async () => {
      await typeFilter.selectOption({ index: 0 });
    });
    await page.keyboard.press("Escape");
  }
  const search = page
    .getByRole("searchbox")
    .or(page.getByPlaceholder(/Buscar|Search/i));
  if (await visible(search)) {
    await search.first().fill("<script>alert(1)</script>");
    await search.first().fill("NTF-");
    await search.first().clear();
  }
}

async function attackPagos(page: Page): Promise<void> {
  const exportBtn = page.getByRole("button", {
    name: /Exportar CSV|Export CSV/i,
  });
  if (await visible(exportBtn)) {
    await expect(exportBtn).toBeEnabled();
  }
  const scope = page.getByRole("tab", { name: /Mes|Month|Año|Year/i });
  if (await visible(scope)) {
    await scope.first().click();
  }
}

async function attackMantenimientos(page: Page): Promise<void> {
  const board = page.getByRole("button", { name: /Tablero|Board/i });
  if (await visible(board)) {
    await board.first().click();
  }
  const add = page.getByRole("button", {
    name: /Nuevo|Agregar|Add|Registrar/i,
  });
  if (await visible(add)) {
    await expect(add.first()).toBeEnabled();
  }
}

async function attackGanancias(page: Page): Promise<void> {
  const hero = page
    .getByTestId("ganancias-faltante")
    .or(page.getByTestId("ganancias-income"));
  await expect(hero.first()).toBeVisible({ timeout: 30_000 });
  await expect(page.getByTestId("ganancias-export-csv")).toBeVisible();
  const yearTab = page.getByRole("tab", { name: /Año entero|Full year/i });
  if (await visible(yearTab)) {
    await yearTab.click();
    await expect(hero.first()).toBeVisible({ timeout: 20_000 });
    await page.getByRole("tab", { name: /^Mes$|^Month$/i }).click();
    await expect(hero.first()).toBeVisible({ timeout: 20_000 });
  }
  const filter = page.getByTestId("ganancias-apt-filter");
  if (await visible(filter)) {
    await filter.click();
    await page.keyboard.press("Escape");
  }
}

async function attackConfig(page: Page): Promise<void> {
  await expect(
    page.getByText(/Configuración|Settings|Configuration/i).first(),
  ).toBeVisible();
  const backup = page.getByRole("button", {
    name: /Exportar|Export|Backup|Respaldo/i,
  });
  if (await visible(backup)) {
    await expect(backup.first()).toBeVisible();
  }
  // Do not click restore / destructive actions.
}

async function attackAcciones(page: Page): Promise<void> {
  const search = page
    .getByRole("searchbox")
    .or(page.getByPlaceholder(/Buscar|Search/i));
  if (await visible(search)) {
    await search.first().fill("mora");
    await search.first().clear();
  }
}

async function attackPersonal(page: Page): Promise<void> {
  await expect(
    page.getByRole("heading", {
      name: /Manejo de empleados|Employee management|Personal/i,
    }),
  ).toBeVisible();
  const add = page.getByRole("button", {
    name: /Nuevo|Agregar|Add|Registrar/i,
  });
  if (await visible(add)) {
    await expect(add.first()).toBeEnabled();
  }
}

async function attackUsuarios(page: Page): Promise<void> {
  await expect(
    page.getByRole("table").or(page.getByRole("row")).first(),
  ).toBeVisible();
}

async function attackPerfil(page: Page): Promise<void> {
  await expect(
    page.getByText(/Perfil|Profile|Usuario|User/i).first(),
  ).toBeVisible();
}

/**
 * Deep-link a forbidden path; expect redirect away.
 */
export async function assertPathDenied(
  page: Page,
  path: AppPath,
): Promise<void> {
  await page.goto(path);
  await expect(page).not.toHaveURL(
    new RegExp(`${path.replace(/\//g, "\\/")}(\\?|$)`),
  );
}
