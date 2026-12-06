import fs from "node:fs";
import os from "node:os";
import path from "node:path";

const ROOT = path.resolve(process.cwd());

/** Packaged Electron binary built by electron-builder. */
export function unpackedExePath(): string {
  return path.join(ROOT, "release", "win-unpacked", "Habitare.exe");
}

/** Isolated userData for e2e (never touches the interactive install profile). */
export function e2eUserDataDir(): string {
  return path.join(os.tmpdir(), "habitare-e2e-userdata");
}

/** Directory where Playwright writes captured errors / screenshots. */
export function e2eArtifactsDir(): string {
  return path.join(ROOT, "e2e-artifacts");
}

/**
 * Ensures the unpacked installer exists before Electron e2e runs.
 */
export function assertUnpackedAppExists(): void {
  const exe = unpackedExePath();
  if (!fs.existsSync(exe)) {
    throw new Error(
      `No se encontró ${exe}. Ejecuta pnpm dist:win antes de los e2e.`,
    );
  }
}
