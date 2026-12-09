import {
  LOGO_KEY,
  loadBranding,
  loadStoredLogoDataUrl,
  saveBranding,
  type Branding,
} from "./brandingStorage";
import {
  loadBackupSettings,
  saveBackupSettings,
  type BackupSettings,
} from "./backupSettings";
import {
  loadBillingCollectionMode,
  parseBillingCollectionMode,
  saveBillingCollectionMode,
  type BillingCollectionMode,
} from "./billingPeriod";
import {
  loadLandlordProfile,
  saveLandlordProfile,
  type LandlordProfile,
} from "./landlordProfile";
import { isSetupComplete, markSetupComplete } from "./setupState";
import { persistTheme, readStoredTheme, type Theme } from "./theme";

const AVATAR_PREFIX = "habitare-avatar:";
const SETUP_DONE_KEY = "habitare-setup-complete";

export type ClientBackupState = {
  landlord: LandlordProfile;
  branding: Branding;
  logoDataUrl: string | null;
  theme: Theme | null;
  backupSettings: BackupSettings;
  billingCollectionMode: BillingCollectionMode;
  setupComplete: boolean;
  avatars: Record<string, string>;
};

/**
 * Snapshot of UI/local preferences that live outside Postgres.
 */
export function collectClientBackupState(): ClientBackupState {
  const avatars: Record<string, string> = {};
  for (let i = 0; i < localStorage.length; i += 1) {
    const key = localStorage.key(i);
    if (!key || !key.startsWith(AVATAR_PREFIX)) continue;
    const value = localStorage.getItem(key);
    if (value?.startsWith("data:image/")) avatars[key] = value;
  }

  const themeRaw = readStoredTheme();
  return {
    landlord: loadLandlordProfile(),
    branding: loadBranding(),
    logoDataUrl: loadStoredLogoDataUrl(),
    theme: themeRaw === "dark" || themeRaw === "light" ? themeRaw : null,
    backupSettings: loadBackupSettings(),
    billingCollectionMode: loadBillingCollectionMode(),
    setupComplete: isSetupComplete(),
    avatars,
  };
}

/**
 * Restore UI/local preferences from a Habitare backup `client` block.
 */
export function applyClientBackupState(client: unknown): void {
  if (!client || typeof client !== "object") return;
  const data = client as Partial<ClientBackupState> & {
    logo?: string;
  };

  if (data.landlord && typeof data.landlord === "object") {
    saveLandlordProfile({
      ...loadLandlordProfile(),
      ...data.landlord,
    });
  }

  if (data.branding && typeof data.branding === "object") {
    saveBranding({
      ...loadBranding(),
      ...data.branding,
    });
  }

  const logo =
    (typeof data.logoDataUrl === "string" && data.logoDataUrl) ||
    (typeof data.logo === "string" && data.logo) ||
    null;
  if (logo?.startsWith("data:image/")) {
    localStorage.setItem(LOGO_KEY, logo);
  }

  if (data.theme === "dark" || data.theme === "light") {
    persistTheme(data.theme);
  }

  if (data.backupSettings && typeof data.backupSettings === "object") {
    saveBackupSettings({
      ...loadBackupSettings(),
      ...data.backupSettings,
    });
  }

  if (typeof data.billingCollectionMode === "string") {
    saveBillingCollectionMode(
      parseBillingCollectionMode(data.billingCollectionMode),
    );
  }

  if (data.setupComplete) {
    markSetupComplete();
  } else if (data.setupComplete === false) {
    localStorage.removeItem(SETUP_DONE_KEY);
  }

  if (data.avatars && typeof data.avatars === "object") {
    for (const [key, value] of Object.entries(data.avatars)) {
      if (
        key.startsWith(AVATAR_PREFIX) &&
        typeof value === "string" &&
        value.startsWith("data:image/")
      ) {
        localStorage.setItem(key, value);
      }
    }
  }
}
