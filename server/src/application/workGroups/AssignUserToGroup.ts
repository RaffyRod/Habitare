import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanManageWorkGroups } from "../../domain/permissions.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import type {
  WorkGroupMembership,
  WorkGroupRepository,
} from "../../domain/workGroup.js";

export type AssignUserToGroupCommand = {
  groupId: string;
  userId: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
  actorPermissions?: readonly PermissionKey[] | null;
};

export class AssignUserToGroup {
  constructor(
    private readonly groups: WorkGroupRepository,
    private readonly users: UserRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: AssignUserToGroupCommand): Promise<WorkGroupMembership> {
    assertCanManageWorkGroups(input.actorRole, input.actorPermissions);

    if (!input.groupId || !input.userId) {
      throw new ValidationError("Grupo y usuario son obligatorios");
    }

    const group = await this.groups.findById(input.groupId);
    if (!group) {
      throw new NotFoundError("Grupo no encontrado");
    }

    const user = await this.users.findById(input.userId);
    if (!user) {
      throw new NotFoundError("Usuario no encontrado");
    }

    const already = await this.groups.isMember(input.groupId, input.userId);
    if (already) {
      throw new ConflictError("El usuario ya pertenece a este grupo");
    }

    const membership = await this.groups.assignUser({
      groupId: input.groupId,
      userId: input.userId,
      assignedByUserId: input.actorUserId,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "assign",
      entityType: "work_group",
      entityId: group.id,
      summary: `Asignó a ${user.username} al grupo «${group.name}»`,
      metadata: { userId: user.id, groupSlug: group.slug },
    });

    return membership;
  }
}
