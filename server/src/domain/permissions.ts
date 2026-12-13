import { ForbiddenError } from "./errors.js";
import type { PermissionKey } from "./permissionCatalog.js";
import {
  expandPermissionsWithPageImplies,
  PERMISSION_KEYS,
} from "./permissionCatalog.js";
import { isPrivilegedAdmin, type UserRole } from "./user.js";

export type PermissionAction = "read" | "create" | "update" | "delete";

export type PermissionHolder = {
  role: UserRole | null | undefined;
  permissions?: readonly PermissionKey[] | null;
};

/** Super admin / admin always have every permission; others need an explicit grant. */
export function hasPermission(
  holder: PermissionHolder | UserRole | null | undefined,
  permission: PermissionKey,
): boolean {
  if (!holder) return false;
  if (typeof holder === "string") {
    return isPrivilegedAdmin(holder);
  }
  if (!holder.role) return false;
  if (isPrivilegedAdmin(holder.role)) return true;
  return (holder.permissions ?? []).includes(permission);
}

export function effectivePermissions(
  role: UserRole | null | undefined,
  permissions: readonly PermissionKey[] | null | undefined,
): PermissionKey[] {
  if (isPrivilegedAdmin(role)) return [...PERMISSION_KEYS];
  return [...(permissions ?? [])];
}

/**
 * Legacy CRUD helper — prefers explicit grants when provided;
 * falls back to role matrix for older call sites.
 */
export function canPerform(
  role: UserRole | null | undefined,
  action: PermissionAction,
  permissions?: readonly PermissionKey[] | null,
): boolean {
  if (!role) return false;
  if (isPrivilegedAdmin(role)) return true;

  if (permissions) {
    if (action === "read") {
      return (
        hasPermission({ role, permissions }, "receipts.view") ||
        hasPermission({ role, permissions }, "tenants.view") ||
        hasPermission({ role, permissions }, "units.view") ||
        hasPermission({ role, permissions }, "maintenance.view")
      );
    }
    if (action === "create") {
      return (
        hasPermission({ role, permissions }, "receipts.generate") ||
        hasPermission({ role, permissions }, "tenants.create") ||
        hasPermission({ role, permissions }, "units.create") ||
        hasPermission({ role, permissions }, "maintenance.create")
      );
    }
    if (action === "update") {
      return (
        hasPermission({ role, permissions }, "tenants.update") ||
        hasPermission({ role, permissions }, "units.update")
      );
    }
    if (action === "delete") {
      return (
        hasPermission({ role, permissions }, "maintenance.delete") ||
        hasPermission({ role, permissions }, "tenants.deactivate")
      );
    }
  }

  // No legacy free-pass: subadmin/operator need an explicit grants list.
  return false;
}

export function canManageUsers(
  role: UserRole | null | undefined,
  permissions?: readonly PermissionKey[] | null,
): boolean {
  return hasPermission({ role, permissions }, "users.manage");
}

export function canManageWorkGroups(
  role: UserRole | null | undefined,
  permissions?: readonly PermissionKey[] | null,
): boolean {
  return hasPermission({ role, permissions }, "groups.manage");
}

export function assertHasPermission(
  holder: PermissionHolder | UserRole | null | undefined,
  permission: PermissionKey,
  message?: string,
): void {
  if (!hasPermission(holder, permission)) {
    throw new ForbiddenError(message ?? `No tiene permiso: ${permission}`);
  }
}

/**
 * Require at least one of the listed permissions.
 */
export function assertHasAnyPermission(
  holder: PermissionHolder | UserRole | null | undefined,
  permissions: readonly PermissionKey[],
  message?: string,
): void {
  if (permissions.some((p) => hasPermission(holder, p))) return;
  throw new ForbiddenError(
    message ?? `No tiene permiso: ${permissions.join(" | ")}`,
  );
}

export function assertCanPerform(
  role: UserRole | null | undefined,
  action: PermissionAction,
  message?: string,
  permissions?: readonly PermissionKey[] | null,
): void {
  if (!canPerform(role, action, permissions)) {
    throw new ForbiddenError(
      message ??
        (action === "update" || action === "delete"
          ? "El subadministrador no puede editar ni borrar datos existentes"
          : "No tiene permiso para esta acción"),
    );
  }
}

export function assertCanManageUsers(
  role: UserRole | null | undefined,
  permissions?: readonly PermissionKey[] | null,
): void {
  if (!canManageUsers(role, permissions)) {
    throw new ForbiddenError("Solo el administrador gestiona usuarios");
  }
}

/**
 * Non-privileged actors cannot grant (on create or update) rights they lack.
 */
export function assertActorCanGrantPermissions(
  actorRole: UserRole,
  actorPermissions: readonly PermissionKey[] | null | undefined,
  granted: readonly PermissionKey[],
): void {
  if (isPrivilegedAdmin(actorRole)) return;
  const actorEffective = new Set(
    expandPermissionsWithPageImplies(actorPermissions ?? []),
  );
  for (const key of granted) {
    if (key === "users.manage" || key === "groups.manage") {
      throw new ForbiddenError(
        "Solo admin o superadmin pueden otorgar gestión de usuarios/grupos",
      );
    }
    if (!actorEffective.has(key)) {
      throw new ForbiddenError(
        `No puede otorgar un permiso que no posee: ${key}`,
      );
    }
  }
}

export function assertCanManageWorkGroups(
  role: UserRole | null | undefined,
  permissions?: readonly PermissionKey[] | null,
): void {
  if (!canManageWorkGroups(role, permissions)) {
    throw new ForbiddenError(
      "Solo el administrador gestiona grupos de trabajo",
    );
  }
}

export function roleDisplayLabel(role: UserRole): string {
  if (role === "super_admin") return "Super admin";
  if (role === "admin") return "Administrador";
  if (role === "subadmin") return "Subadministrador";
  return "Operador";
}

export function rolePermissionSummary(
  role: UserRole,
  permissions?: readonly PermissionKey[] | null,
): string {
  if (isPrivilegedAdmin(role)) return "Acceso total";
  const list = permissions ?? [];
  if (list.length === 0) return "Sin permisos asignados";
  if (list.includes("receipts.generate")) {
    return `${list.length} permisos · incluye generar recibos`;
  }
  return `${list.length} permisos asignados`;
}
