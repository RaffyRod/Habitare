import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import type { PasswordHasher } from "../../domain/security.js";
import type {
  CreateUserInput,
  UpdateUserProfileInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import { UpdateOwnProfile } from "./UpdateOwnProfile.js";

class MemoryUsers implements UserRepository {
  constructor(private row: UserWithSecrets | null) {}
  async findByUsername() {
    return this.row;
  }
  async findById(id: string) {
    if (!this.row || this.row.id !== id) return null;
    const { passwordHash: _, ...user } = this.row;
    return user;
  }
  async findByIdWithSecrets(id: string) {
    if (!this.row || this.row.id !== id) return null;
    return this.row;
  }
  async list() {
    if (!this.row) return [];
    const { passwordHash: _, ...user } = this.row;
    return [user];
  }
  async create(
    _input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    throw new Error("not used");
  }
  async updateProfile(id: string, input: UpdateUserProfileInput) {
    if (!this.row || this.row.id !== id) return null;
    this.row = {
      ...this.row,
      ...input,
      updatedAt: new Date(),
    };
    const { passwordHash: _, ...user } = this.row;
    return user;
  }
  async count() {
    return this.row ? 1 : 0;
  }
}

class MemoryPasswords implements PasswordHasher {
  async hash(password: string) {
    return `hash:${password}`;
  }
  async verify(hash: string, password: string) {
    return hash === `hash:${password}`;
  }
}

class MemoryAudit implements AuditLogRepository {
  items: AuditLogEntry[] = [];
  async create(input: CreateAuditLogInput) {
    const row: AuditLogEntry = {
      id: `a${this.items.length + 1}`,
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    };
    this.items.push(row);
    return row;
  }
  async list() {
    return this.items;
  }
}

const base: UserWithSecrets = {
  id: "u1",
  username: "admin",
  displayName: "Mariel Moreta",
  email: "admin@moretareyes.com",
  role: "admin",
  isActive: true,
  permissions: [],
  passwordHash: "hash:admin123",
  createdAt: new Date("2026-01-01"),
  updatedAt: new Date("2026-01-01"),
};

describe("UpdateOwnProfile", () => {
  it("updates name and email", async () => {
    const users = new MemoryUsers({ ...base });
    const useCase = new UpdateOwnProfile(
      users,
      new MemoryPasswords(),
      new MemoryAudit(),
    );
    const user = await useCase.execute({
      userId: "u1",
      displayName: "Mariel M.",
      email: "mariel@moretareyes.com",
      actorUsername: "admin",
    });
    expect(user.displayName).toBe("Mariel M.");
    expect(user.email).toBe("mariel@moretareyes.com");
  });

  it("updates username", async () => {
    const users = new MemoryUsers({ ...base });
    const useCase = new UpdateOwnProfile(
      users,
      new MemoryPasswords(),
      new MemoryAudit(),
    );
    const user = await useCase.execute({
      userId: "u1",
      username: "MarielAdmin",
      actorUsername: "admin",
    });
    expect(user.username).toBe("marieladmin");
  });

  it("changes password with current password", async () => {
    const users = new MemoryUsers({ ...base });
    const useCase = new UpdateOwnProfile(
      users,
      new MemoryPasswords(),
      new MemoryAudit(),
    );
    await useCase.execute({
      userId: "u1",
      currentPassword: "admin123",
      newPassword: "nueva456",
      actorUsername: "admin",
    });
    const secrets = await users.findByIdWithSecrets("u1");
    expect(secrets?.passwordHash).toBe("hash:nueva456");
  });

  it("rejects wrong current password", async () => {
    const useCase = new UpdateOwnProfile(
      new MemoryUsers({ ...base }),
      new MemoryPasswords(),
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        userId: "u1",
        currentPassword: "wrong",
        newPassword: "nueva456",
        actorUsername: "admin",
      }),
    ).rejects.toThrow(/Contraseña actual incorrecta/);
  });
});
