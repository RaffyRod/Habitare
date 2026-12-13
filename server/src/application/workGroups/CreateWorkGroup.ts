import { ConflictError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanManageWorkGroups } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";
import type {
  CreateWorkGroupInput,
  WorkGroup,
  WorkGroupRepository,
} from "../../domain/workGroup.js";
import { slugifyGroupName } from "../../domain/workGroup.js";

export type CreateWorkGroupCommand = CreateWorkGroupInput & {
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
  actorPermissions?: readonly PermissionKey[] | null;
};

export class CreateWorkGroup {
  constructor(
    private readonly groups: WorkGroupRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: CreateWorkGroupCommand): Promise<WorkGroup> {
    assertCanManageWorkGroups(input.actorRole, input.actorPermissions);

    const name = input.name.trim();
    if (!name) {
      throw new ValidationError("Nombre del grupo es obligatorio");
    }

    const slug = input.slug?.trim() || slugifyGroupName(name);
    if (!slug) {
      throw new ValidationError("Slug del grupo inválido");
    }

    const existing = await this.groups.findBySlug(slug);
    if (existing) {
      throw new ConflictError("Ya existe un grupo con ese identificador");
    }

    const group = await this.groups.create({
      name,
      slug,
      description: input.description ?? null,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "work_group",
      entityId: group.id,
      summary: `Creó grupo de trabajo «${group.name}»`,
      metadata: { slug: group.slug },
    });

    return group;
  }
}
