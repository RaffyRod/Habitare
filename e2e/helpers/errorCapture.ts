import fs from "node:fs";
import path from "node:path";
import type { ConsoleMessage, Page } from "@playwright/test";
import { e2eArtifactsDir } from "./paths";

export type CapturedError = {
  at: string;
  source: "pageerror" | "console" | "main" | "dialog";
  message: string;
};

/**
 * Collects renderer + main-process style errors during an Electron session.
 */
export class ErrorCapture {
  readonly errors: CapturedError[] = [];
  private readonly logPath: string;

  constructor(runId = "session") {
    this.logPath = path.join(e2eArtifactsDir(), `errors-${runId}.jsonl`);
    fs.mkdirSync(e2eArtifactsDir(), { recursive: true });
    fs.writeFileSync(this.logPath, "", "utf8");
  }

  /**
   * Attach page-level listeners for uncaught exceptions and console errors.
   */
  attachPage(page: Page): void {
    page.on("pageerror", (error) => {
      this.record("pageerror", error.message);
    });
    page.on("console", (msg: ConsoleMessage) => {
      if (msg.type() === "error") {
        this.record("console", msg.text());
      }
    });
    page.on("dialog", async (dialog) => {
      this.record("dialog", `${dialog.type()}: ${dialog.message()}`);
      await dialog.dismiss();
    });
  }

  /**
   * Persist a captured error line for later inspection.
   */
  record(
    source: CapturedError["source"],
    message: string,
  ): void {
    const entry: CapturedError = {
      at: new Date().toISOString(),
      source,
      message,
    };
    this.errors.push(entry);
    fs.appendFileSync(this.logPath, `${JSON.stringify(entry)}\n`, "utf8");
  }

  /**
   * Write a final dump of all captured errors.
   */
  flushSummary(fileName = "errors-summary.json"): string {
    const out = path.join(e2eArtifactsDir(), fileName);
    fs.writeFileSync(out, JSON.stringify(this.errors, null, 2), "utf8");
    return out;
  }
}
