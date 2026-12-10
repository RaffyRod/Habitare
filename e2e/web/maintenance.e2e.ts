import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAsAdmin } from "./helpers/auth";
import { openMaintBoard, seedBoardCards } from "./helpers/maintenance";

test.describe("Mantenimientos", () => {
  test.beforeEach(async ({ page }) => {
    await allure.epic("Habitare");
    await allure.feature("Mantenimientos");
    await loginAsAdmin(page);
    await goTo(page, "/mantenimientos");
    await expect(
      page.getByRole("heading", { name: "Inversión", exact: true }),
    ).toBeVisible();
  });

  test("positivo: muestra Registro y Tablero", async ({ page }) => {
    await allure.story("Vistas Registro/Tablero");
    await allure.severity("critical");
    await expect(
      page
        .getByRole("tablist", { name: "Tipo de inversión" })
        .getByRole("tab", { name: /Mantenimientos/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Registro", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Tablero", exact: true }).first(),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Ocultar formulario|Registrar gasto/i }),
    ).toBeVisible();
  });

  test("positivo: abre Tablero kanban", async ({ page }) => {
    await allure.story("Kanban");
    await allure.severity("critical");
    await openMaintBoard(page);
    await expect(page.getByTestId("board-col-todo")).toBeVisible();
    await expect(page.getByTestId("board-col-in_progress")).toBeVisible();
    await expect(page.getByTestId("board-col-done")).toBeVisible();
    await expect(
      page.getByRole("button", { name: /Nuevo registro/i }),
    ).toBeVisible();
  });

  test("positivo: columnas, clave MNT, tooltip y paginación", async ({
    page,
    request,
  }) => {
    await allure.story("Board rail + tooltip + pager");
    await allure.severity("critical");

    const seeded = await seedBoardCards(request, { doneCount: 6 });
    const todo = seeded.cards.find((c) => c.status === "todo");
    expect(todo).toBeTruthy();

    await page.reload();
    await loginAsAdmin(page);
    await goTo(page, "/mantenimientos");
    await openMaintBoard(page);

    await expect(page.getByTestId("board-col-todo-count")).toBeVisible();
    await expect(page.getByTestId("board-col-done-count")).toBeVisible();

    const todoCard = page.getByTestId(`board-card-${todo!.id}`);
    for (let i = 0; i < 8; i += 1) {
      if (await todoCard.isVisible().catch(() => false)) break;
      const next = page.getByTestId("board-col-todo-next");
      if (!(await next.isEnabled().catch(() => false))) break;
      await next.click();
    }
    await expect(todoCard).toBeVisible();
    await expect(todoCard.getByText(/^MNT-/)).toBeVisible();
    await expect(
      todoCard.getByRole("heading", { name: todo!.title }),
    ).toBeVisible();

    await todoCard.hover();
    const hint = page.getByTestId(`board-card-hint-${todo!.id}`);
    await expect(hint).toBeVisible();
    await expect(hint.locator(".maint-board-card__hint-title")).toHaveText(
      todo!.title,
    );
    await expect(hint.getByText("Creado por", { exact: true })).toBeVisible();
    await expect(hint.getByText("Fecha", { exact: true })).toBeVisible();

    const donePager = page.getByTestId("board-col-done-pagination");
    await expect(donePager).toBeVisible();
    await expect(page.getByTestId("board-col-done-page")).toHaveText(/1\//);
    await page.getByTestId("board-col-done-next").click();
    await expect(page.getByTestId("board-col-done-page")).toHaveText(/2\//);
    await page.getByTestId("board-col-done-prev").click();
    await expect(page.getByTestId("board-col-done-page")).toHaveText(/1\//);
  });

  test("negativo: formulario visible sin enviar basura", async ({ page }) => {
    await allure.story("Formulario vacío");
    await allure.severity("normal");
    await page
      .getByRole("button", { name: "Registro", exact: true })
      .first()
      .click();
    await expect(
      page.getByRole("heading", { name: /Registrar gasto/i }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "Inversión", exact: true }),
    ).toBeVisible();
  });
});
