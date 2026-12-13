import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { User, UserRepository, UserRole } from "../../domain/user.js";

export class ListUsers {
  constructor(private readonly users: UserRepository) {}

  async execute(
    actorRole: UserRole,
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<User[]> {
    assertCanManageUsers(actorRole, actorPermissions);
    return this.users.list();
  }
}
