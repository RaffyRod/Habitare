import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { ConflictError, ForbiddenError } from "../../domain/errors.js";
import type {
  AssignUserToGroupInput,
  CreateWorkGroupInput,
  WorkGroup,
  WorkGroupMembership,
  WorkGroupRepository,
} from "../../domain/workGroup.js";
import { CreateWorkGroup } from "./CreateWorkGroup.js";

class MemoryGroups implements WorkGroupRepository {
  constructor(private readonly rows: WorkGroup[] = []) {}
  members = new Map<string, string[]>();

  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((g) => g.id === id) ?? null;
  }
  async findBySlug(slug: string) {
    return this.rows.find((g) => g.slug === slug) ?? null;
  }
  async create(input: CreateWorkGroupInput): Promise<WorkGroup> {
    const group: WorkGroup = {
      id: crypto.randomUUID(),
      name: input.name,
      slug: input.slug ?? input.name.toLowerCase(),
      description: input.description ?? null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(group);
    return group;
  }
  async listMemberIds(groupId: string) {
    return this.members.get(groupId) ?? [];
  }
  async listGroupsForUser(userId: string) {
    return this.rows.filter((g) =>
      (this.members.get(g.id) ?? []).includes(userId),
    );
  }
  async assignUser(
    input: AssignUserToGroupInput,
  ): Promise<WorkGroupMembership> {
    const list = this.members.get(input.groupId) ?? [];
    list.push(input.userId);
    this.members.set(input.groupId, list);
    return {
      id: crypto.randomUUID(),
      groupId: input.groupId,
      userId: input.userId,
      assignedByUserId: input.assignedByUserId,
      assignedAt: new Date(),
    };
  }
  async isMember(groupId: string, userId: string) {
    return (this.members.get(groupId) ?? []).includes(userId);
  }
}

class MemoryAudit implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];
  async create(input: CreateAuditLogInput) {
    const entry: AuditLogEntry = {
      id: crypto.randomUUID(),
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    };
    this.entries.push(entry);
    return entry;
  }
  async list() {
    return this.entries;
  }
}

describe("CreateWorkGroup", () => {
  it("creates mantenimiento group with slug and audit", async () => {
    const audit = new MemoryAudit();
    const useCase = new CreateWorkGroup(new MemoryGroups(), audit);
    const group = await useCase.execute({
      name: "Mantenimiento",
      description: "Área técnica",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(group.slug).toBe("mantenimiento");
    expect(audit.entries[0]?.entityType).toBe("work_group");
  });

  it("rejects duplicate slug", async () => {
    const groups = new MemoryGroups([
      {
        id: "g1",
        name: "Mantenimiento",
        slug: "mantenimiento",
        description: null,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const useCase = new CreateWorkGroup(groups, new MemoryAudit());
    await expect(
      useCase.execute({
        name: "Mantenimiento",
        actorRole: "admin",
        actorUserId: "a1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("forbids subadmin from creating groups", async () => {
    const useCase = new CreateWorkGroup(new MemoryGroups(), new MemoryAudit());
    await expect(
      useCase.execute({
        name: "Limpieza",
        actorRole: "subadmin",
        actorUserId: "u1",
        actorUsername: "sub",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows subadmin with groups.manage to create groups", async () => {
    const useCase = new CreateWorkGroup(new MemoryGroups(), new MemoryAudit());
    const group = await useCase.execute({
      name: "Limpieza",
      actorRole: "subadmin",
      actorUserId: "u1",
      actorUsername: "sub",
      actorPermissions: ["groups.manage"],
    });
    expect(group.slug).toBe("limpieza");
  });
});
