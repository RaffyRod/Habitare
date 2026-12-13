/** Shown once on the login screen after sleep/hibernate logout. */
export const SLEEP_LOGOUT_MESSAGE =
  "Sesión cerrada: el equipo entró en suspensión. Vuelve a iniciar sesión.";

/** Visible window + stalled clock → OS sleep (screen may still count as visible). */
export const SLEEP_GAP_VISIBLE_MS = 30_000;

/**
 * Hidden tab timers are heavily throttled (~1 min). Require a larger stall so
 * switching away from Habitare does not look like sleep.
 */
export const SLEEP_GAP_HIDDEN_MS = 120_000;

export const SLEEP_POLL_MS = 5_000;

/**
 * Whether a wall-clock gap between polls means the machine likely slept.
 */
export function shouldLogoutForClockGap(
  gapMs: number,
  visibilityState: DocumentVisibilityState,
): boolean {
  if (!Number.isFinite(gapMs) || gapMs < SLEEP_GAP_VISIBLE_MS) return false;
  if (visibilityState === "visible") return true;
  return gapMs >= SLEEP_GAP_HIDDEN_MS;
}

export type SleepLogoutWatcher = {
  dispose: () => void;
};

type SleepLogoutWatcherOptions = {
  now?: () => number;
  setIntervalFn?: (
    handler: () => void,
    ms: number,
  ) => ReturnType<typeof setInterval>;
  clearIntervalFn?: (id: ReturnType<typeof setInterval>) => void;
  documentRef?: Pick<
    Document,
    "addEventListener" | "removeEventListener" | "visibilityState"
  >;
  intervalMs?: number;
};

/**
 * Logs out when the OS resumes a frozen page, or when the poll clock jumps
 * past the sleep thresholds (fallback when freeze/resume is missing).
 */
export function startSleepLogoutWatcher(
  onSleep: () => void,
  options: SleepLogoutWatcherOptions = {},
): SleepLogoutWatcher {
  const doc = options.documentRef ?? document;
  const now = options.now ?? Date.now;
  const setIntervalFn = options.setIntervalFn ?? setInterval;
  const clearIntervalFn = options.clearIntervalFn ?? clearInterval;
  const intervalMs = options.intervalMs ?? SLEEP_POLL_MS;

  let armed = true;
  const fire = () => {
    if (!armed) return;
    armed = false;
    onSleep();
  };

  const onResume = () => {
    fire();
  };
  doc.addEventListener("resume", onResume);

  let lastTick = now();
  const timer = setIntervalFn(() => {
    const t = now();
    const gap = t - lastTick;
    lastTick = t;
    const visibility: DocumentVisibilityState =
      doc.visibilityState === "hidden" ? "hidden" : "visible";
    if (shouldLogoutForClockGap(gap, visibility)) {
      fire();
    }
  }, intervalMs);

  return {
    dispose: () => {
      armed = false;
      doc.removeEventListener("resume", onResume);
      clearIntervalFn(timer);
    },
  };
}
