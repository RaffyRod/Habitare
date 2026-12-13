import { afterEach, describe, expect, it, vi } from "vitest";
import {
  SLEEP_GAP_HIDDEN_MS,
  SLEEP_GAP_VISIBLE_MS,
  SLEEP_LOGOUT_MESSAGE,
  shouldLogoutForClockGap,
  startSleepLogoutWatcher,
} from "./sessionSleep";

describe("shouldLogoutForClockGap", () => {
  it("ignores normal poll intervals", () => {
    expect(shouldLogoutForClockGap(5_000, "visible")).toBe(false);
    expect(shouldLogoutForClockGap(29_999, "visible")).toBe(false);
    expect(shouldLogoutForClockGap(29_999, "hidden")).toBe(false);
  });

  it("treats ≥30s stall while visible as sleep (lid sleep / lock screen)", () => {
    expect(shouldLogoutForClockGap(SLEEP_GAP_VISIBLE_MS, "visible")).toBe(true);
    expect(shouldLogoutForClockGap(45_000, "visible")).toBe(true);
  });

  it("does not treat typical background-tab throttle (~60s) as sleep", () => {
    expect(shouldLogoutForClockGap(60_000, "hidden")).toBe(false);
    expect(shouldLogoutForClockGap(SLEEP_GAP_HIDDEN_MS - 1, "hidden")).toBe(
      false,
    );
  });

  it("treats long hidden stalls as sleep/hibernate", () => {
    expect(shouldLogoutForClockGap(SLEEP_GAP_HIDDEN_MS, "hidden")).toBe(true);
    expect(shouldLogoutForClockGap(10 * 60_000, "hidden")).toBe(true);
  });
});

describe("startSleepLogoutWatcher", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it("fires once on document resume (Page Lifecycle after freeze)", () => {
    const listeners = new Map<string, EventListener>();
    const doc = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: (type: string, fn: EventListener) => {
        listeners.set(type, fn);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };
    const onSleep = vi.fn();
    const watcher = startSleepLogoutWatcher(onSleep, {
      documentRef: doc,
      setIntervalFn: () => 1 as unknown as ReturnType<typeof setInterval>,
      clearIntervalFn: () => undefined,
    });

    listeners.get("resume")?.(new Event("resume"));
    listeners.get("resume")?.(new Event("resume"));

    expect(onSleep).toHaveBeenCalledTimes(1);
    expect(SLEEP_LOGOUT_MESSAGE.length).toBeGreaterThan(10);
    watcher.dispose();
  });

  it("fires when visible poll clock jumps ≥30s (simulated sleep)", () => {
    vi.useFakeTimers();
    let now = 1_000_000;
    const doc = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const onSleep = vi.fn();
    const watcher = startSleepLogoutWatcher(onSleep, {
      documentRef: doc,
      now: () => now,
      intervalMs: 5_000,
    });

    now += 5_000;
    vi.advanceTimersByTime(5_000);
    expect(onSleep).not.toHaveBeenCalled();

    now += SLEEP_GAP_VISIBLE_MS;
    vi.advanceTimersByTime(5_000);
    expect(onSleep).toHaveBeenCalledTimes(1);

    now += SLEEP_GAP_VISIBLE_MS;
    vi.advanceTimersByTime(5_000);
    expect(onSleep).toHaveBeenCalledTimes(1);

    watcher.dispose();
  });

  it("does not fire for a 60s hidden-tab throttle gap", () => {
    vi.useFakeTimers();
    let now = 1_000_000;
    const doc = {
      visibilityState: "hidden" as DocumentVisibilityState,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const onSleep = vi.fn();
    const watcher = startSleepLogoutWatcher(onSleep, {
      documentRef: doc,
      now: () => now,
      intervalMs: 5_000,
    });

    now += 60_000;
    vi.advanceTimersByTime(5_000);
    expect(onSleep).not.toHaveBeenCalled();

    watcher.dispose();
  });

  it("fires for a 2+ minute hidden gap (hibernate while minimized)", () => {
    vi.useFakeTimers();
    let now = 1_000_000;
    const doc = {
      visibilityState: "hidden" as DocumentVisibilityState,
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    };
    const onSleep = vi.fn();
    const watcher = startSleepLogoutWatcher(onSleep, {
      documentRef: doc,
      now: () => now,
      intervalMs: 5_000,
    });

    now += SLEEP_GAP_HIDDEN_MS;
    vi.advanceTimersByTime(5_000);
    expect(onSleep).toHaveBeenCalledTimes(1);

    watcher.dispose();
  });

  it("dispose prevents further resume callbacks", () => {
    const listeners = new Map<string, EventListener>();
    const doc = {
      visibilityState: "visible" as DocumentVisibilityState,
      addEventListener: (type: string, fn: EventListener) => {
        listeners.set(type, fn);
      },
      removeEventListener: (type: string) => {
        listeners.delete(type);
      },
    };
    const onSleep = vi.fn();
    const watcher = startSleepLogoutWatcher(onSleep, {
      documentRef: doc,
      setIntervalFn: () => 1 as unknown as ReturnType<typeof setInterval>,
      clearIntervalFn: () => undefined,
    });
    watcher.dispose();
    listeners.get("resume")?.(new Event("resume"));
    expect(onSleep).not.toHaveBeenCalled();
  });
});
