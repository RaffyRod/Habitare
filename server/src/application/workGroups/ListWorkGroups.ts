import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanManageWorkGroups } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";
import type {
  WorkGroupWithMembers,
  WorkGroupRepository,
} from "../../domain/workGroup.js";

export class ListWorkGroups {
  constructor(private readonly groups: WorkGroupRepository) {}

  async execute(
    actorRole: UserRole,
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<WorkGroupWithMembers[]> {
    assertCanManageWorkGroups(actorRole, actorPermissions);
    const items = await this.groups.list();
    const withMembers: WorkGroupWithMembers[] = [];
    for (const group of items) {
      const memberUserIds = await this.groups.listMemberIds(group.id);
      withMembers.push({ ...group, memberUserIds });
    }
    return withMembers;
  }
}
