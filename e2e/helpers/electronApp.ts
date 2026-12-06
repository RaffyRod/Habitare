import fs from "node:fs";
import path from "node:path";
import {
  _electron as electron,
  type ElectronApplication,
  type Page,
} from "@playwright/test";
import { ErrorCapture } from "./errorCapture";
import {
  assertUnpackedAppExists,
  e2eArtifactsDir,
  e2eUserDataDir,
  unpackedExePath,
} from "./paths";

export type LaunchedHabitare = {
  app: ElectronApplication;
  page: Page;
  capture: ErrorCapture;
  userDataDir: string;
  close: () => Promise<void>;
};

/**
 * Launch the local unpacked Habitare build with an isolated userData dir.
 */
export async function launchHabitareApp(
  runId = "default",
): Promise<LaunchedHabitare> {
  assertUnpackedAppExists();

  const userDataDir = e2eUserDataDir();
  fs.mkdirSync(userDataDir, { recursive: true });
  fs.mkdirSync(e2eArtifactsDir(), { recursive: true });

  const capture = new ErrorCapture(runId);
  const mainLogPath = path.join(e2eArtifactsDir(), `main-${runId}.log`);
  const mainLog = fs.createWriteStream(mainLogPath, { flags: "a" });

  const app = await electron.launch({
    executablePath: unpackedExePath(),
    args: [`--user-data-dir=${userDataDir}`],
    env: {
      ...process.env,
      HABITARE_E2E: "1",
    },
    timeout: 120_000,
  });

  app.process().stdout?.on("data", (chunk: Buffer) => {
    const text = chunk.toString("utf8");
    mainLog.write(`[stdout] ${text}`);
  });
  app.process().stderr?.on("data", (chunk: Buffer) => {
    const text = chunk.toString("utf8");
    mainLog.write(`[stderr] ${text}`);
    capture.record("main", text.trim());
  });

  const page = await app.firstWindow({ timeout: 120_000 });
  capture.attachPage(page);
  await page.waitForLoadState("domcontentloaded");

  return {
    app,
    page,
    capture,
    userDataDir,
    async close() {
      capture.flushSummary(`errors-${runId}-summary.json`);
      mainLog.end();
      await app.close();
    },
  };
}
