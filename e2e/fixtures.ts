import { test as base, expect } from "@playwright/test";
import {
  cleanE2eUserDataOnly,
  cleanE2eWorkspace,
  killHabitareProcesses,
} from "./helpers/cleanup";
import {
  launchHabitareApp,
  type LaunchedHabitare,
} from "./helpers/electronApp";

type HabitareFixtures = {
  habitare: LaunchedHabitare;
};

/**
 * Electron fixture: cleans workspace, launches unpacked Habitare, closes + cleans.
 */
export const test = base.extend<HabitareFixtures>({
  habitare: async ({}, use, testInfo) => {
    killHabitareProcesses();
    cleanE2eWorkspace();

    const session = await launchHabitareApp(
      testInfo.title.replace(/\W+/g, "_").slice(0, 48),
    );

    await use(session);

    const screenshotPath = testInfo.outputPath("final.png");
    await session.page.screenshot({ path: screenshotPath, fullPage: true });
    await session.close();
    cleanE2eUserDataOnly();
  },
});

export { expect };
