import { eq, inArray } from "drizzle-orm";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { isPermissionKey } from "../../domain/permissionCatalog.js";
import type {
  SetUserPermissionsInput,
  UserPermissionRepository,
} from "../../domain/userPermission.js";
import type { Db } from "./client.js";
import { userPermissions } from "./schema.js";

export class PostgresUserPermissionRepository
  implements UserPermissionRepository
{
  constructor(private readonly db: Db["db"]) {}

  async listForUser(userId: string): Promise<PermissionKey[]> {
    const rows = await this.db
      .select({ permission: userPermissions.permission })
      .from(userPermissions)
      .where(eq(userPermissions.userId, userId));
    return rows
      .map((r) => r.permission)
      .filter(isPermissionKey);
  }

  async listForUsers(
    userIds: string[],
  ): Promise<Map<string, PermissionKey[]>> {
    const map = new Map<string, PermissionKey[]>();
    for (const id of userIds) map.set(id, []);
    if (userIds.length === 0) return map;

    const rows = await this.db
      .select({
        userId: userPermissions.userId,
        permission: userPermissions.permission,
      })
      .from(userPermissions)
      .where(inArray(userPermissions.userId, userIds));

    for (const row of rows) {
      if (!isPermissionKey(row.permission)) continue;
      const list = map.get(row.userId) ?? [];
      list.push(row.permission);
      map.set(row.userId, list);
    }
    return map;
  }

  async replaceForUser(
    input: SetUserPermissionsInput,
  ): Promise<PermissionKey[]> {
    await this.db
      .delete(userPermissions)
      .where(eq(userPermissions.userId, input.userId));

    const unique = [...new Set(input.permissions)];
    if (unique.length > 0) {
      await this.db.insert(userPermissions).values(
        unique.map((permission) => ({
          userId: input.userId,
          permission,
          grantedByUserId: input.grantedByUserId,
        })),
      );
    }
    return unique;
  }
}
