import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { ConflictError, ForbiddenError } from "../../domain/errors.js";
import type {
  CreateUserInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import type {
  AssignUserToGroupInput,
  CreateWorkGroupInput,
  WorkGroup,
  WorkGroupMembership,
  WorkGroupRepository,
} from "../../domain/workGroup.js";
import { AssignUserToGroup } from "./AssignUserToGroup.js";

class MemoryUsers implements UserRepository {
  constructor(private readonly rows: UserWithSecrets[]) {}
  async findByUsername(username: string) {
    return this.rows.find((u) => u.username === username) ?? null;
  }
  async findById(id: string) {
    const row = this.rows.find((u) => u.id === id);
    if (!row) return null;
    const { passwordHash: _, ...user } = row;
    return user;
  }
  async findByIdWithSecrets(id: string) {
    return this.rows.find((u) => u.id === id) ?? null;
  }
  async list(): Promise<User[]> {
    return this.rows.map(({ passwordHash: _, ...u }) => u);
  }
  async create(
    _input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    throw new Error("not used");
  }
  async updateProfile() {
    return null;
  }
  async count() {
    return this.rows.length;
  }
}

class MemoryGroups implements WorkGroupRepository {
  constructor(private readonly rows: WorkGroup[]) {}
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
  async create(_input: CreateWorkGroupInput): Promise<WorkGroup> {
    throw new Error("not used");
  }
  async listMemberIds(groupId: string) {
    return this.members.get(groupId) ?? [];
  }
  async listGroupsForUser() {
    return [];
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

const subadmin: UserWithSecrets = {
  id: "u-sub",
  username: "lperez",
  displayName: "Luis Pérez",
  email: null,
  role: "subadmin",
  isActive: true,
  permissions: ["receipts.generate"],
  passwordHash: "hash:x",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const group: WorkGroup = {
  id: "g-mant",
  name: "Mantenimiento",
  slug: "mantenimiento",
  description: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("AssignUserToGroup", () => {
  it("assigns subadmin to mantenimiento and audits", async () => {
    const groups = new MemoryGroups([group]);
    const audit = new MemoryAudit();
    const useCase = new AssignUserToGroup(
      groups,
      new MemoryUsers([subadmin]),
      audit,
    );

    const membership = await useCase.execute({
      groupId: group.id,
      userId: subadmin.id,
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });

    expect(membership.userId).toBe(subadmin.id);
    expect(audit.entries[0]?.action).toBe("assign");
    expect(audit.entries[0]?.summary).toContain("lperez");
  });

  it("rejects duplicate membership", async () => {
    const groups = new MemoryGroups([group]);
    groups.members.set(group.id, [subadmin.id]);
    const useCase = new AssignUserToGroup(
      groups,
      new MemoryUsers([subadmin]),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        groupId: group.id,
        userId: subadmin.id,
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("forbids subadmin from assigning members", async () => {
    const useCase = new AssignUserToGroup(
      new MemoryGroups([group]),
      new MemoryUsers([subadmin]),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        groupId: group.id,
        userId: subadmin.id,
        actorRole: "subadmin",
        actorUserId: subadmin.id,
        actorUsername: subadmin.username,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("allows subadmin with groups.manage to assign members", async () => {
    const groups = new MemoryGroups([group]);
    const useCase = new AssignUserToGroup(
      groups,
      new MemoryUsers([subadmin]),
      new MemoryAudit(),
    );
    const membership = await useCase.execute({
      groupId: group.id,
      userId: subadmin.id,
      actorRole: "subadmin",
      actorUserId: "u-delegated",
      actorUsername: "delegated",
      actorPermissions: ["groups.manage"],
    });
    expect(membership.userId).toBe(subadmin.id);
  });
});
