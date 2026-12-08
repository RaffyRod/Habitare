import { hasPermission, type PermissionKey } from "./permissions";

export type UserRole = "super_admin" | "admin" | "subadmin" | "operator";

export function isPrivilegedAdmin(role: UserRole | null | undefined): boolean {
  return role === "super_admin" || role === "admin";
}

export function isSuperAdmin(role: UserRole | null | undefined): boolean {
  return role === "super_admin";
}

export type AuthUser = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  permissions: PermissionKey[];
};

export const AUTH_STORAGE_KEY = "habitare-session";

/** Demo credentials for local mock auth until API exists. */
const USERS: Record<string, { password: string; user: AuthUser }> = {
  admin: {
    password: "admin123",
    user: {
      id: "demo-admin",
      username: "admin",
      displayName: "Mariel Moreta",
      email: "admin@moretareyes.com",
      role: "admin",
      permissions: [],
    },
  },
  creyes: {
    password: "operador123",
    user: {
      id: "demo-creyes",
      username: "creyes",
      displayName: "Carlos Reyes",
      email: null,
      role: "subadmin",
      permissions: [
        "pages.dashboard",
        "pages.tenants",
        "pages.receipts_new",
        "pages.receipts_history",
        "receipts.generate",
        "receipts.view",
        "tenants.view",
        "units.view",
      ],
    },
  },
};
export type LoginResult =
  { ok: true; user: AuthUser } | { ok: false; error: string };

/** Validate credentials. App always starts at login; no persistent auto-login. */
export function authenticate(username: string, password: string): LoginResult {
  const key = username.trim().toLowerCase();
  if (!key || !password) {
    return { ok: false, error: "Usuario y contraseña son obligatorios" };
  }
  const entry = USERS[key];
  if (!entry || entry.password !== password) {
    return { ok: false, error: "Credenciales incorrectas" };
  }
  return { ok: true, user: entry.user };
}

export function userHas(
  user: AuthUser | null,
  permission: PermissionKey,
): boolean {
  if (!user) return false;
  return hasPermission(user.permissions, permission, user.role);
}

export function canPrintReceipts(user: AuthUser | null): boolean {
  return userHas(user, "receipts.generate");
}

export function canManageConfig(user: AuthUser | null): boolean {
  return userHas(user, "config.manage");
}

export function canManageUsers(user: AuthUser | null): boolean {
  return userHas(user, "users.manage");
}

export function canCreateData(user: AuthUser | null): boolean {
  if (!user) return false;
  return (
    userHas(user, "tenants.create") ||
    userHas(user, "units.create") ||
    userHas(user, "maintenance.create") ||
    userHas(user, "receipts.generate")
  );
}

export function canEditExistingData(user: AuthUser | null): boolean {
  return (
    userHas(user, "tenants.update") ||
    userHas(user, "units.update") ||
    isPrivilegedAdmin(user?.role)
  );
}

export function canDeleteData(user: AuthUser | null): boolean {
  return (
    userHas(user, "maintenance.delete") ||
    userHas(user, "tenants.deactivate") ||
    isPrivilegedAdmin(user?.role)
  );
}

export function roleDisplayLabel(role: UserRole): string {
  if (role === "super_admin") return "Super admin";
  if (role === "admin") return "Administrador";
  if (role === "subadmin") return "Subadministrador";
  return "Operador";
}

export function rolePermissionSummary(
  role: UserRole,
  permissions?: readonly string[] | null,
): string {
  if (isPrivilegedAdmin(role)) return "Acceso total";
  const list = permissions ?? [];
  if (list.length === 0) return "Sin permisos asignados";
  if (list.includes("receipts.generate")) {
    return `${list.length} permisos · incluye generar recibos`;
  }
  return `${list.length} permisos asignados`;
}
