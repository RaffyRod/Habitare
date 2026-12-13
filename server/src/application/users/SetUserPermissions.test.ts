import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { ForbiddenError, ValidationError } from "../../domain/errors.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type {
  CreateUserInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import type {
  SetUserPermissionsInput,
  UserPermissionRepository,
} from "../../domain/userPermission.js";
import { SetUserPermissions } from "./SetUserPermissions.js";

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

class MemoryPerms implements UserPermissionRepository {
  store = new Map<string, PermissionKey[]>();
  async listForUser(userId: string) {
    return this.store.get(userId) ?? [];
  }
  async listForUsers(userIds: string[]) {
    const map = new Map<string, PermissionKey[]>();
    for (const id of userIds) map.set(id, this.store.get(id) ?? []);
    return map;
  }
  async replaceForUser(input: SetUserPermissionsInput) {
    this.store.set(input.userId, [...input.permissions]);
    return [...input.permissions];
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
  displayName: "Luis",
  email: null,
  role: "subadmin",
  isActive: true,
  permissions: ["receipts.view"],
  passwordHash: "hash:x",
  createdAt: new Date(),
  updatedAt: new Date(),
};

const peerAdmin: UserWithSecrets = {
  id: "u-admin-2",
  username: "admin.ofic",
  displayName: "Oficina",
  email: null,
  role: "admin",
  isActive: true,
  permissions: [],
  passwordHash: "hash:x",
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("SetUserPermissions", () => {
  it("lets admin grant only historial page and expands implied rights", async () => {
    const perms = new MemoryPerms();
    const audit = new MemoryAudit();
    const useCase = new SetUserPermissions(
      new MemoryUsers([subadmin]),
      perms,
      audit,
    );

    const result = await useCase.execute({
      userId: "u-sub",
      permissions: ["pages.receipts_history"],
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });

    expect(result.permissions).toContain("pages.receipts_history");
    expect(result.permissions).toContain("receipts.view");
    expect(result.permissions).not.toContain("pages.dashboard");
    expect(result.permissions).not.toContain("receipts.generate");
    expect(audit.entries[0]?.summary).toContain(
      "Actualizó pantallas de lperez",
    );
    expect(audit.entries[0]?.metadata).toMatchObject({ kind: "pages" });
  });

  it("rejects invalid permission keys", async () => {
    const useCase = new SetUserPermissions(
      new MemoryUsers([subadmin]),
      new MemoryPerms(),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        userId: "u-sub",
        permissions: ["hack.all"],
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("blocks admin from editing another admin pages", async () => {
    const useCase = new SetUserPermissions(
      new MemoryUsers([peerAdmin]),
      new MemoryPerms(),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        userId: "u-admin-2",
        permissions: ["pages.dashboard"],
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("forbids non-admin from changing permissions", async () => {
    const useCase = new SetUserPermissions(
      new MemoryUsers([subadmin]),
      new MemoryPerms(),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        userId: "u-sub",
        permissions: ["receipts.generate"],
        actorRole: "subadmin",
        actorUserId: "u-sub",
        actorUsername: "lperez",
        actorPermissions: ["receipts.generate"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("blocks users.manage holder from granting keys they do not hold", async () => {
    const target: UserWithSecrets = {
      ...subadmin,
      id: "u-target",
      username: "target",
    };
    const useCase = new SetUserPermissions(
      new MemoryUsers([target]),
      new MemoryPerms(),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        userId: "u-target",
        permissions: ["pages.ganancias", "users.manage"],
        actorRole: "subadmin",
        actorUserId: "u-delegated",
        actorUsername: "delegated",
        actorPermissions: ["users.manage", "pages.tenants", "tenants.view"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });
});
