import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import {
  ConflictError,
  ForbiddenError,
  ValidationError,
} from "../../domain/errors.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { PasswordHasher } from "../../domain/security.js";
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
import { CreateUser } from "./CreateUser.js";

class MemoryUsers implements UserRepository {
  constructor(private readonly rows: UserWithSecrets[] = []) {}

  async findByUsername(username: string) {
    return this.rows.find((u) => u.username === username.toLowerCase()) ?? null;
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
  async create(input: CreateUserInput & { passwordHash: string }) {
    const user: UserWithSecrets = {
      id: crypto.randomUUID(),
      username: input.username,
      displayName: input.displayName,
      email: input.email ?? null,
      role: input.role,
      isActive: true,
      permissions: [],
      passwordHash: input.passwordHash,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(user);
    const { passwordHash: _, ...publicUser } = user;
    return publicUser;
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

const hasher: PasswordHasher = {
  hash: async (plain) => `hash:${plain}`,
  verify: async (hash, plain) => hash === `hash:${plain}`,
};

describe("CreateUser", () => {
  it("creates a subadmin with default generate-receipt permission", async () => {
    const users = new MemoryUsers();
    const audit = new MemoryAudit();
    const perms = new MemoryPerms();
    const useCase = new CreateUser(users, hasher, audit, perms);

    const user = await useCase.execute({
      username: "Mantenimiento1",
      displayName: "Luis Pérez",
      role: "subadmin",
      password: "secreto1",
      actorRole: "admin",
      actorUserId: "admin-1",
      actorUsername: "admin",
    });

    expect(user.username).toBe("mantenimiento1");
    expect(user.role).toBe("subadmin");
    expect(user.permissions).toContain("receipts.generate");
    expect(audit.entries).toHaveLength(1);
  });

  it("rejects non-admin actors", async () => {
    const useCase = new CreateUser(
      new MemoryUsers(),
      hasher,
      new MemoryAudit(),
      new MemoryPerms(),
    );
    await expect(
      useCase.execute({
        username: "x",
        displayName: "X",
        role: "subadmin",
        password: "secreto1",
        actorRole: "subadmin",
        actorUserId: "u1",
        actorUsername: "x",
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("blocks admin from creating another admin", async () => {
    const useCase = new CreateUser(
      new MemoryUsers(),
      hasher,
      new MemoryAudit(),
      new MemoryPerms(),
    );
    await expect(
      useCase.execute({
        username: "otro.admin",
        displayName: "Otro",
        role: "admin",
        password: "secreto1",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });

  it("allows super_admin to create an admin", async () => {
    const audit = new MemoryAudit();
    const useCase = new CreateUser(
      new MemoryUsers(),
      hasher,
      audit,
      new MemoryPerms(),
    );
    const user = await useCase.execute({
      username: "oficina",
      displayName: "Oficina",
      role: "admin",
      password: "secreto1",
      actorRole: "super_admin",
      actorUserId: "super-1",
      actorUsername: "superadmin",
    });
    expect(user.role).toBe("admin");
    expect(audit.entries[0]?.summary).toContain("pantallas: Todas");
  });

  it("blocks users.manage holder from creating with grants they lack", async () => {
    const useCase = new CreateUser(
      new MemoryUsers(),
      hasher,
      new MemoryAudit(),
      new MemoryPerms(),
    );
    await expect(
      useCase.execute({
        username: "escalado",
        displayName: "Escalado",
        role: "operator",
        password: "secreto1",
        permissions: ["pages.ganancias"],
        actorRole: "subadmin",
        actorUserId: "u-delegated",
        actorUsername: "delegated",
        actorPermissions: ["users.manage", "pages.tenants", "tenants.view"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("blocks delegated manager from granting users.manage", async () => {
    const useCase = new CreateUser(
      new MemoryUsers(),
      hasher,
      new MemoryAudit(),
      new MemoryPerms(),
    );
    await expect(
      useCase.execute({
        username: "peer",
        displayName: "Peer",
        role: "operator",
        password: "secreto1",
        permissions: ["users.manage", "pages.tenants"],
        actorRole: "subadmin",
        actorUserId: "u-delegated",
        actorUsername: "delegated",
        actorPermissions: ["users.manage", "pages.tenants", "tenants.view"],
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);
  });

  it("rejects duplicate username", async () => {
    const users = new MemoryUsers([
      {
        id: "1",
        username: "creyes",
        displayName: "Carlos",
        email: null,
        role: "subadmin",
        isActive: true,
        permissions: [],
        passwordHash: "hash:x",
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const useCase = new CreateUser(
      users,
      hasher,
      new MemoryAudit(),
      new MemoryPerms(),
    );
    await expect(
      useCase.execute({
        username: "creyes",
        displayName: "Otro",
        role: "subadmin",
        password: "secreto1",
        actorRole: "admin",
        actorUserId: "admin-1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });
});
