import { execFileSync } from "node:child_process";
import fs from "node:fs";
import { e2eArtifactsDir, e2eUserDataDir } from "./paths";

/**
 * Kill leftover Habitare / embedded postgres processes from prior runs.
 */
export function killHabitareProcesses(): void {
  const commands = [
    ["taskkill", ["/F", "/IM", "Habitare.exe", "/T"]],
    ["taskkill", ["/F", "/IM", "postgres.exe", "/T"]],
  ] as const;

  for (const [bin, args] of commands) {
    try {
      execFileSync(bin, args, { stdio: "ignore" });
    } catch {
      // process not running
    }
  }
}

/**
 * Wipe e2e userData and recreate a clean artifacts folder.
 */
export function cleanE2eWorkspace(): void {
  killHabitareProcesses();
  const userData = e2eUserDataDir();
  if (fs.existsSync(userData)) {
    fs.rmSync(userData, { recursive: true, force: true });
  }
  fs.mkdirSync(userData, { recursive: true });

  const artifacts = e2eArtifactsDir();
  if (fs.existsSync(artifacts)) {
    fs.rmSync(artifacts, { recursive: true, force: true });
  }
  fs.mkdirSync(artifacts, { recursive: true });
}

/**
 * Remove e2e userData after the suite (keeps artifacts for inspection).
 */
export function cleanE2eUserDataOnly(): void {
  killHabitareProcesses();
  const userData = e2eUserDataDir();
  if (fs.existsSync(userData)) {
    fs.rmSync(userData, { recursive: true, force: true });
  }
}
