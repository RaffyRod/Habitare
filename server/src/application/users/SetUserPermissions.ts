import type { AuditLogRepository } from "../../domain/audit.js";
import {
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import {
  expandPermissionsWithPageImplies,
  formatPageAccessDiff,
  isPermissionKey,
  pageKeysFrom,
  type PermissionKey,
  PERMISSION_KEYS,
} from "../../domain/permissionCatalog.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { User, UserRepository, UserRole } from "../../domain/user.js";
import { isPrivilegedAdmin, isSuperAdmin } from "../../domain/user.js";
import type { UserPermissionRepository } from "../../domain/userPermission.js";

export type SetUserPermissionsCommand = {
  userId: string;
  permissions: string[];
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
  actorPermissions?: PermissionKey[];
};

export class SetUserPermissions {
  constructor(
    private readonly users: UserRepository,
    private readonly userPermissions: UserPermissionRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(
    input: SetUserPermissionsCommand,
  ): Promise<User & { permissions: PermissionKey[] }> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const user = await this.users.findById(input.userId);
    if (!user) {
      throw new NotFoundError("Usuario no encontrado");
    }
    if (isSuperAdmin(user.role) && !isSuperAdmin(input.actorRole)) {
      throw new ForbiddenError("No se pueden editar pantallas del super admin");
    }
    if (
      user.role === "admin" &&
      user.id !== input.actorUserId &&
      !isSuperAdmin(input.actorRole)
    ) {
      throw new ForbiddenError(
        "Solo el super admin puede editar pantallas de un admin",
      );
    }

    const before = await this.userPermissions.listForUser(user.id);

    const next: PermissionKey[] = [];
    for (const raw of input.permissions) {
      if (!isPermissionKey(raw)) {
        throw new ValidationError(`Permiso inválido: ${raw}`);
      }
      if (!next.includes(raw)) next.push(raw);
    }

    // Privileged accounts always keep the full set in practice.
    // Page grants expand to the feature rights those screens need.
    const stored = isPrivilegedAdmin(user.role)
      ? [...PERMISSION_KEYS]
      : expandPermissionsWithPageImplies(next);

    // Non-privileged actors cannot grant rights they do not hold.
    if (!isPrivilegedAdmin(input.actorRole)) {
      const actorEffective = new Set(
        expandPermissionsWithPageImplies(input.actorPermissions ?? []),
      );
      for (const key of stored) {
        if (!actorEffective.has(key)) {
          throw new ForbiddenError(
            `No puede otorgar un permiso que no posee: ${key}`,
          );
        }
      }
    }

    const permissions = await this.userPermissions.replaceForUser({
      userId: user.id,
      permissions: stored,
      grantedByUserId: input.actorUserId,
    });

    const diff = formatPageAccessDiff(before, permissions);
    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "user",
      entityId: user.id,
      summary: `Actualizó pantallas de ${user.username} · ${diff.summaryPart}`,
      metadata: {
        kind: "pages",
        before: pageKeysFrom(before),
        after: pageKeysFrom(permissions),
        added: diff.added,
        removed: diff.removed,
        permissions,
      },
    });

    return { ...user, permissions };
  }
}
