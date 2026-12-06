import type { PermissionKey } from "./permissionCatalog.js";

export type UserPermissionGrant = {
  userId: string;
  permission: PermissionKey;
  grantedByUserId: string | null;
  grantedAt: Date;
};

export type SetUserPermissionsInput = {
  userId: string;
  permissions: PermissionKey[];
  grantedByUserId: string;
};

/** Port — per-user permission grants. */
export interface UserPermissionRepository {
  listForUser(userId: string): Promise<PermissionKey[]>;
  listForUsers(userIds: string[]): Promise<Map<string, PermissionKey[]>>;
  replaceForUser(input: SetUserPermissionsInput): Promise<PermissionKey[]>;
}
