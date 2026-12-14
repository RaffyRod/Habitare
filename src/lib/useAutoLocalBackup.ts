import { useEffect, useRef } from "react";
import type { AuthUser } from "./auth";
import { userHas } from "./auth";
import {
  AUTO_BACKUP_LAST_RUN_KEY,
  loadBackupSettings,
  shouldRunAutoBackup,
} from "./backupSettings";
import { runLocalBackup } from "./runLocalBackup";

/**
 * While the desktop session is open, run the weekly local backup on schedule.
 */
export function useAutoLocalBackup(
  token: string | null | undefined,
  user: AuthUser | null,
): void {
  const runningRef = useRef(false);

  useEffect(() => {
    if (!token || !user) return;
    if (user.role !== "admin" && user.role !== "super_admin") return;
    if (!userHas(user, "config.manage")) return;
    if (!window.habitare?.saveBackup) return;

    const tick = () => {
      if (runningRef.current) return;
      const settings = loadBackupSettings();
      const lastAuto = localStorage.getItem(AUTO_BACKUP_LAST_RUN_KEY);
      if (!shouldRunAutoBackup(new Date(), settings, lastAuto)) return;

      runningRef.current = true;
      void runLocalBackup({ token, openFolder: false })
        .then(() => {
          localStorage.setItem(
            AUTO_BACKUP_LAST_RUN_KEY,
            new Date().toISOString(),
          );
        })
        .catch(() => undefined)
        .finally(() => {
          runningRef.current = false;
        });
    };

    tick();
    const id = window.setInterval(tick, 60_000);
    return () => window.clearInterval(id);
  }, [token, user]);
}
