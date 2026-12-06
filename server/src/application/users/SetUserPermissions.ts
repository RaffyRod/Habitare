import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import {
  expandPermissionsWithPageImplies,
  isPermissionKey,
  type PermissionKey,
  PERMISSION_KEYS,
} from "../../domain/permissionCatalog.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { User, UserRepository, UserRole } from "../../domain/user.js";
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
    if (user.role === "admin" && user.id !== input.actorUserId) {
      // Keep other admins at full access; still allow storing grants for display.
    }

    const next: PermissionKey[] = [];
    for (const raw of input.permissions) {
      if (!isPermissionKey(raw)) {
        throw new ValidationError(`Permiso inválido: ${raw}`);
      }
      if (!next.includes(raw)) next.push(raw);
    }

    // Admin accounts always keep the full set in practice.
    // Page grants expand to the feature rights those screens need.
    const stored =
      user.role === "admin"
        ? [...PERMISSION_KEYS]
        : expandPermissionsWithPageImplies(next);

    const permissions = await this.userPermissions.replaceForUser({
      userId: user.id,
      permissions: stored,
      grantedByUserId: input.actorUserId,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "user",
      entityId: user.id,
      summary: `Actualizó permisos de ${user.username} (${permissions.length})`,
      metadata: { permissions },
    });

    return { ...user, permissions };
  }
}
