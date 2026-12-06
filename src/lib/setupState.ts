import { BRANDING_KEY, LOGO_KEY } from "./brandingStorage";

const SETUP_DONE_KEY = "habitare-setup-complete";

export type PriorInstallInfo = {
  hasAppData: boolean;
  hasPgData: boolean;
  hasDbBackups: boolean;
  hasDocumentsHabitare: boolean;
};

/**
 * Whether the first-run company/logo/DB wizard was completed.
 * Also true if the user already saved branding/logo (existing installs).
 */
export function isSetupComplete(): boolean {
  if (localStorage.getItem(SETUP_DONE_KEY) === "1") return true;
  if (localStorage.getItem(BRANDING_KEY) || localStorage.getItem(LOGO_KEY)) {
    return true;
  }
  return false;
}

export function markSetupComplete(): void {
  localStorage.setItem(SETUP_DONE_KEY, "1");
}

/**
 * Detect leftover install data (AppData / DB Backups / Documents).
 * Electron only; returns nulls as false in browser.
 */
export async function detectPriorInstall(): Promise<PriorInstallInfo> {
  if (!window.habitare?.detectPriorInstall) {
    return {
      hasAppData: false,
      hasPgData: false,
      hasDbBackups: false,
      hasDocumentsHabitare: false,
    };
  }
  return window.habitare.detectPriorInstall();
}

export function hasPriorInstall(info: PriorInstallInfo): boolean {
  return info.hasPgData || info.hasAppData || info.hasDbBackups;
}
