import { expect, test } from "@playwright/test";
import * as allure from "allure-js-commons";
import { goTo, loginAs } from "./helpers/auth";
import {
  ALL_CHAT_PERSONAS,
  CHAT_QA_PERSONAS,
  CHAT_USER_PERSONAS,
} from "./helpers/personas";
import { setAppTheme } from "./helpers/theme";

const MORA_HEADING = /Cola de mora|Late-fee queue/i;

test.describe("Panel 15+5 · ataque Cola de mora", () => {
  test.beforeEach(async () => {
    await allure.epic("Habitare");
    await allure.feature("Cola de mora · personas chat");
  });

  for (const persona of CHAT_USER_PERSONAS.filter((p) => p.canMora)) {
    test(`U · ${persona.username} (${persona.focus}) abre /mora`, async ({
      page,
    }) => {
      await allure.story(persona.displayName);
      await allure.severity("critical");
      await loginAs(page, persona.username, persona.password);
      await goTo(page, "/notificaciones/mora");
      await expect(
        page.getByRole("heading", { name: MORA_HEADING }),
      ).toBeVisible();
      if (persona.canConfigPct) {
        await expect(page.locator("#mora-pct")).toBeEnabled();
      } else {
        await expect(page.locator("#mora-pct")).toBeDisabled();
      }
    });
  }

  for (const persona of CHAT_USER_PERSONAS.filter((p) => !p.canMora)) {
    test(`U · ${persona.username} sin permiso no ve nav Mora`, async ({
      page,
    }) => {
      await allure.story(`${persona.displayName} · sin mora`);
      await allure.severity("normal");
      await loginAs(page, persona.username, persona.password);
      await expect(
        page
          .getByRole("navigation", { name: /Secciones|Sections/i })
          .locator('a[href="/notificaciones/mora"]'),
      ).toHaveCount(0);
    });
  }

  for (const persona of CHAT_QA_PERSONAS) {
    test(`QA · ${persona.username} (${persona.focus}) abre /mora`, async ({
      page,
    }) => {
      await allure.story(persona.displayName);
      await allure.severity("critical");
      await loginAs(page, persona.username, persona.password);
      if (persona.username === "qa_dark") {
        await setAppTheme(page, "dark");
      }
      if (persona.username === "qa_light") {
        await setAppTheme(page, "light");
      }
      await goTo(page, "/notificaciones/mora");
      await expect(
        page.getByRole("heading", { name: MORA_HEADING }),
      ).toBeVisible();
      await expect(page.locator("#mora-pct")).toBeEnabled();
    });
  }

  test("panel seed: 15 usuarios + 7 QA (5 + 2 visual) pueden autenticarse", async ({
    request,
  }) => {
    await allure.story("Login API panel completo");
    await allure.severity("critical");
    expect(CHAT_USER_PERSONAS).toHaveLength(15);
    expect(CHAT_QA_PERSONAS.length).toBeGreaterThanOrEqual(5);
    for (const persona of ALL_CHAT_PERSONAS) {
      const res = await request.post("http://127.0.0.1:8787/api/auth/login", {
        data: { username: persona.username, password: persona.password },
      });
      expect(
        res.ok(),
        `login ${persona.username} → ${res.status()}`,
      ).toBeTruthy();
    }
  });
});
