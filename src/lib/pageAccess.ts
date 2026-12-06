import type { AuthUser } from "./auth";
import { hasPermission, type PermissionKey } from "./permissions";

export type AppPageId =
  | "dashboard"
  | "tenants"
  | "contracts"
  | "receipts_new"
  | "notifications"
  | "receipts_history"
  | "payments"
  | "maintenance"
  | "config";

export type AppNavItem = {
  id: AppPageId;
  to: string;
  label: string;
  short: string;
  icon: string;
  pagePermission: PermissionKey;
};

export const APP_NAV: AppNavItem[] = [
  {
    id: "dashboard",
    to: "/dashboard",
    label: "Dashboard",
    short: "Dashboard",
    icon: "▣",
    pagePermission: "pages.dashboard",
  },
  {
    id: "tenants",
    to: "/inquilinos",
    label: "Inquilinos",
    short: "Inquilinos",
    icon: "☰",
    pagePermission: "pages.tenants",
  },
  {
    id: "contracts",
    to: "/contratos",
    label: "Contratos",
    short: "Contratos",
    icon: "▤",
    pagePermission: "pages.contracts",
  },
  {
    id: "receipts_new",
    to: "/recibo",
    label: "Generar recibo",
    short: "Recibo",
    icon: "✎",
    pagePermission: "pages.receipts_new",
  },
  {
    id: "notifications",
    to: "/notificaciones",
    label: "Notificaciones",
    short: "Notificaciones",
    icon: "✉",
    pagePermission: "pages.notifications",
  },
  {
    id: "receipts_history",
    to: "/historial",
    label: "Historial recibos",
    short: "Historial",
    icon: "◷",
    pagePermission: "pages.receipts_history",
  },
  {
    id: "maintenance",
    to: "/mantenimientos",
    label: "Inversión mantenimiento",
    short: "Inversión",
    icon: "⚒",
    pagePermission: "pages.maintenance",
  },
  {
    id: "payments",
    to: "/pagos",
    label: "Historial pagos",
    short: "Pagos",
    icon: "$",
    pagePermission: "pages.payments",
  },
  {
    id: "config",
    to: "/configuracion",
    label: "Configuración",
    short: "Config",
    icon: "⚙",
    pagePermission: "pages.config",
  },
];

const PATH_TO_PAGE = new Map(
  APP_NAV.map((item) => [item.to, item] as const),
);

export function canAccessPage(
  user: AuthUser | null,
  pagePermission: PermissionKey,
): boolean {
  if (!user) return false;
  return hasPermission(user.permissions, pagePermission, user.role);
}

export function canAccessPath(user: AuthUser | null, path: string): boolean {
  const item = PATH_TO_PAGE.get(path);
  if (!item) return Boolean(user);
  return canAccessPage(user, item.pagePermission);
}

export function visibleNavFor(user: AuthUser | null): AppNavItem[] {
  return APP_NAV.filter((item) => canAccessPage(user, item.pagePermission));
}

/** First page the user may open after login. */
export function homePathFor(user: AuthUser | null): string {
  const visible = visibleNavFor(user);
  return visible[0]?.to ?? "/login";
}
