/** Mirrors server permission catalog for UI + client checks. */
export const PERMISSION_KEYS = [
  "pages.dashboard",
  "pages.tenants",
  "pages.contracts",
  "pages.receipts_new",
  "pages.notifications",
  "pages.receipts_history",
  "pages.payments",
  "pages.maintenance",
  "pages.ganancias",
  "pages.config",
  "receipts.generate",
  "receipts.view",
  "tenants.view",
  "tenants.create",
  "tenants.update",
  "tenants.deactivate",
  "units.view",
  "units.create",
  "units.update",
  "maintenance.view",
  "maintenance.create",
  "maintenance.delete",
  "users.manage",
  "groups.manage",
  "audit.view",
  "config.manage",
] as const;

export type PermissionKey = (typeof PERMISSION_KEYS)[number];

export type PermissionDefinition = {
  key: PermissionKey;
  label: string;
  group: string;
};

export const PERMISSION_CATALOG: PermissionDefinition[] = [
  { key: "pages.dashboard", label: "Dashboard", group: "Páginas" },
  { key: "pages.tenants", label: "Inquilinos", group: "Páginas" },
  { key: "pages.contracts", label: "Contratos", group: "Páginas" },
  { key: "pages.receipts_new", label: "Generar recibo", group: "Páginas" },
  {
    key: "pages.notifications",
    label: "Notificaciones",
    group: "Páginas",
  },
  {
    key: "pages.receipts_history",
    label: "Historial de recibos",
    group: "Páginas",
  },
  { key: "pages.payments", label: "Historial de pagos", group: "Páginas" },
  {
    key: "pages.maintenance",
    label: "Inversión (mantenimiento y legales)",
    group: "Páginas",
  },
  {
    key: "pages.ganancias",
    label: "Contabilidad",
    group: "Páginas",
  },
  { key: "pages.config", label: "Configuración", group: "Páginas" },
  {
    key: "receipts.generate",
    label: "Generar e imprimir recibos",
    group: "Recibos",
  },
  { key: "receipts.view", label: "Ver historial de recibos", group: "Recibos" },
  { key: "tenants.view", label: "Ver inquilinos", group: "Inquilinos" },
  { key: "tenants.create", label: "Crear inquilinos", group: "Inquilinos" },
  { key: "tenants.update", label: "Editar inquilinos", group: "Inquilinos" },
  {
    key: "tenants.deactivate",
    label: "Dar de baja inquilinos",
    group: "Inquilinos",
  },
  { key: "units.view", label: "Ver unidades / aptos", group: "Unidades" },
  { key: "units.create", label: "Agregar unidades / aptos", group: "Unidades" },
  { key: "units.update", label: "Editar unidades / aptos", group: "Unidades" },
  {
    key: "maintenance.view",
    label: "Ver inversión en mantenimiento",
    group: "Mantenimiento",
  },
  {
    key: "maintenance.create",
    label: "Registrar gastos de mantenimiento",
    group: "Mantenimiento",
  },
  {
    key: "maintenance.delete",
    label: "Borrar gastos de mantenimiento",
    group: "Mantenimiento",
  },
  { key: "users.manage", label: "Gestionar usuarios", group: "Administración" },
  {
    key: "groups.manage",
    label: "Gestionar grupos de trabajo",
    group: "Administración",
  },
  {
    key: "audit.view",
    label: "Ver historial de cambios",
    group: "Administración",
  },
  {
    key: "config.manage",
    label: "Editar configuración",
    group: "Administración",
  },
];

export const PAGE_IMPLIED_PERMISSIONS: Partial<
  Record<PermissionKey, PermissionKey[]>
> = {
  "pages.dashboard": ["tenants.view", "receipts.view"],
  "pages.tenants": ["tenants.view", "units.view"],
  "pages.contracts": ["tenants.view", "tenants.update"],
  "pages.receipts_new": ["receipts.generate", "receipts.view", "tenants.view"],
  "pages.notifications": ["tenants.view", "receipts.generate"],
  "pages.receipts_history": ["receipts.view", "tenants.view"],
  "pages.payments": ["receipts.view", "tenants.view"],
  "pages.maintenance": ["maintenance.view", "tenants.view"],
  "pages.ganancias": ["receipts.view", "maintenance.view", "tenants.view"],
  /** Must match server permissionCatalog — never imply users/groups. */
  "pages.config": ["config.manage", "audit.view"],
};

export function expandPermissionsWithPageImplies(
  permissions: readonly PermissionKey[],
): PermissionKey[] {
  const set = new Set<PermissionKey>(permissions);
  for (const key of permissions) {
    const implied = PAGE_IMPLIED_PERMISSIONS[key];
    if (implied) {
      for (const p of implied) set.add(p);
    }
  }
  return PERMISSION_KEYS.filter((k) => set.has(k));
}

export function defaultPermissionsForRole(
  role: "super_admin" | "admin" | "subadmin" | "operator",
): PermissionKey[] {
  if (role === "super_admin" || role === "admin") return [...PERMISSION_KEYS];
  if (role === "subadmin") {
    return expandPermissionsWithPageImplies([
      "pages.dashboard",
      "pages.tenants",
      "pages.contracts",
      "pages.receipts_new",
      "pages.notifications",
      "pages.receipts_history",
      "pages.payments",
      "pages.maintenance",
      "receipts.generate",
      "receipts.view",
      "tenants.view",
      "tenants.create",
      "units.view",
      "units.create",
      "maintenance.view",
      "maintenance.create",
    ]);
  }
  return expandPermissionsWithPageImplies([
    "pages.dashboard",
    "pages.receipts_new",
    "pages.notifications",
    "pages.receipts_history",
    "pages.tenants",
    "pages.contracts",
    "receipts.generate",
    "receipts.view",
    "tenants.view",
    "units.view",
  ]);
}

export function hasPermission(
  permissions: readonly string[] | null | undefined,
  key: PermissionKey,
  role?: string | null,
): boolean {
  if (role === "admin" || role === "super_admin") return true;
  return (permissions ?? []).includes(key);
}

/** Page grants an admin can toggle for subadmin / operator. */
export const ASSIGNABLE_PAGE_KEYS: PermissionKey[] = [
  "pages.dashboard",
  "pages.tenants",
  "pages.contracts",
  "pages.receipts_new",
  "pages.notifications",
  "pages.receipts_history",
  "pages.payments",
  "pages.maintenance",
];

const PAGE_LABEL_SHORT: Partial<Record<PermissionKey, string>> = {
  "pages.dashboard": "Dashboard",
  "pages.tenants": "Inquilinos",
  "pages.contracts": "Contratos",
  "pages.receipts_new": "Recibo",
  "pages.notifications": "Notificaciones",
  "pages.receipts_history": "Historial",
  "pages.payments": "Pagos",
  "pages.maintenance": "Inversión",
  "pages.ganancias": "Contabilidad",
  "pages.config": "Configuración",
};

export function isPagePermission(key: string): key is PermissionKey {
  return (
    key.startsWith("pages.") &&
    (PERMISSION_KEYS as readonly string[]).includes(key)
  );
}

export function pageKeysFrom(permissions: readonly string[]): PermissionKey[] {
  return permissions.filter(isPagePermission);
}

export function pagePermissionLabel(key: PermissionKey): string {
  return PAGE_LABEL_SHORT[key] ?? key.replace(/^pages\./, "");
}

/** One-line list of visible screens for tooltips. */
export function formatPageAccessSummary(
  permissions: readonly string[],
): string {
  const pages = pageKeysFrom(permissions);
  if (pages.length === 0) return "Sin pantallas";
  return pages.map(pagePermissionLabel).join(" · ");
}

export function pageAccessCountLabel(
  role: string,
  permissions: readonly string[],
): string {
  if (role === "admin" || role === "super_admin") return "Todas";
  const n = pageKeysFrom(permissions).length;
  if (n === 0) return "0 pantallas";
  if (n === 1) return "1 pantalla";
  return `${n} pantallas`;
}
