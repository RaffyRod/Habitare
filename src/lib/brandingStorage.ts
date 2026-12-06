export const BRANDING_KEY = "habitare-branding";
export const LOGO_KEY = "habitare-logo-dataurl";

export type Branding = {
  loginSubtitle: string;
  residentialName: string;
  sidebarLabel: string;
  tagline: string;
};

const DEFAULT_BRANDING: Branding = {
  loginSubtitle: "Administración · Moreta Reyes Residencial",
  residentialName: "Moreta Reyes Residencial",
  sidebarLabel: "Moreta Reyes",
  tagline: "Tu espacio, tu hogar",
};

/**
 * Load UI branding from localStorage.
 */
export function loadBranding(): Branding {
  const raw = localStorage.getItem(BRANDING_KEY);
  if (!raw) return { ...DEFAULT_BRANDING };
  return JSON.parse(raw) as Branding;
}

/**
 * Persist UI branding.
 */
export function saveBranding(branding: Branding): void {
  localStorage.setItem(BRANDING_KEY, JSON.stringify(branding));
}
