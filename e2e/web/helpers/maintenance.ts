import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";
import { loginApi } from "./tenants";

const API = "http://127.0.0.1:8787";

export type SeededBoardCard = {
  id: string;
  title: string;
  status: "todo" | "in_progress" | "done";
};

/**
 * Creates maintenance cards for board e2e (current year/month).
 */
export async function seedBoardCards(
  request: APIRequestContext,
  opts?: { doneCount?: number },
): Promise<{
  token: string;
  year: number;
  month: number;
  cards: SeededBoardCard[];
}> {
  const token = await loginApi(request);
  const now = new Date();
  const year = now.getFullYear();
  const month = now.getMonth() + 1;
  const isoDay = `${year}-${String(month).padStart(2, "0")}-08`;
  const stamp = Date.now().toString(36);
  const doneCount = opts?.doneCount ?? 6;
  const cards: SeededBoardCard[] = [];

  async function create(
    status: SeededBoardCard["status"],
    title: string,
  ): Promise<void> {
    const res = await request.post(`${API}/api/maintenance`, {
      headers: { Authorization: `Bearer ${token}` },
      data: {
        title,
        description: `Detalle ${status} ${stamp}`,
        cost: 1500.5,
        scope: "area",
        areaName: `Lobby E2E ${stamp}`,
        periodKind: "month",
        periodYear: year,
        periodMonth: month,
        performedOn: isoDay,
        status,
        category: "general",
      },
    });
    expect(res.ok()).toBeTruthy();
    const body = (await res.json()) as {
      id: string;
      title: string;
      status: string;
    };
    cards.push({
      id: body.id,
      title: body.title,
      status: body.status as SeededBoardCard["status"],
    });
  }

  await create("todo", `E2E board todo ${stamp}`);
  await create("in_progress", `E2E board progress ${stamp}`);
  for (let i = 0; i < doneCount; i += 1) {
    await create("done", `E2E board done ${i + 1} ${stamp}`);
  }

  return { token, year, month, cards };
}

/**
 * Opens the kanban board view on Inversión.
 */
export async function openMaintBoard(page: Page): Promise<void> {
  await page
    .getByRole("button", { name: "Tablero", exact: true })
    .first()
    .click();
  await expect(page.getByTestId("maint-board")).toBeVisible();
}
