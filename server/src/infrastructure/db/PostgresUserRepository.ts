import { count, eq, inArray } from "drizzle-orm";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { isPermissionKey } from "../../domain/permissionCatalog.js";
import type {
  CreateUserInput,
  UpdateUserProfileInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import type { Db } from "./client.js";
import { userPermissions, users } from "./schema.js";

function baseUser(
  row: typeof users.$inferSelect,
  permissions: PermissionKey[] = [],
): User {
  return {
    id: row.id,
    username: row.username,
    displayName: row.displayName,
    email: row.email,
    role: row.role,
    isActive: row.isActive,
    permissions,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly db: Db["db"]) {}

  private async permissionsFor(userIds: string[]): Promise<Map<string, PermissionKey[]>> {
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

  async findByUsername(username: string): Promise<UserWithSecrets | null> {
    const rows = await this.db
      .select()
      .from(users)
      .where(eq(users.username, username.toLowerCase()))
      .limit(1);
    if (!rows[0]) return null;
    const perms = await this.permissionsFor([rows[0].id]);
    return {
      ...baseUser(rows[0], perms.get(rows[0].id) ?? []),
      passwordHash: rows[0].passwordHash,
    };
  }

  async findById(id: string): Promise<User | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!rows[0]) return null;
    const perms = await this.permissionsFor([id]);
    return baseUser(rows[0], perms.get(id) ?? []);
  }

  async findByIdWithSecrets(id: string): Promise<UserWithSecrets | null> {
    const rows = await this.db.select().from(users).where(eq(users.id, id)).limit(1);
    if (!rows[0]) return null;
    const perms = await this.permissionsFor([id]);
    return {
      ...baseUser(rows[0], perms.get(id) ?? []),
      passwordHash: rows[0].passwordHash,
    };
  }

  async list(): Promise<User[]> {
    const rows = await this.db.select().from(users);
    const perms = await this.permissionsFor(rows.map((r) => r.id));
    return rows.map((row) => baseUser(row, perms.get(row.id) ?? []));
  }

  async create(
    input: CreateUserInput & { passwordHash: string },
  ): Promise<User> {
    const rows = await this.db
      .insert(users)
      .values({
        username: input.username.toLowerCase(),
        displayName: input.displayName,
        email: input.email ?? null,
        role: input.role,
        passwordHash: input.passwordHash,
      })
      .returning();
    return baseUser(rows[0]!, []);
  }

  async updateProfile(
    id: string,
    input: UpdateUserProfileInput,
  ): Promise<User | null> {
    const rows = await this.db
      .update(users)
      .set({
        ...(input.username !== undefined
          ? { username: input.username.toLowerCase() }
          : {}),
        ...(input.displayName !== undefined
          ? { displayName: input.displayName }
          : {}),
        ...(input.email !== undefined ? { email: input.email } : {}),
        ...(input.passwordHash !== undefined
          ? { passwordHash: input.passwordHash }
          : {}),
        updatedAt: new Date(),
      })
      .where(eq(users.id, id))
      .returning();
    if (!rows[0]) return null;
    const perms = await this.permissionsFor([id]);
    return baseUser(rows[0], perms.get(id) ?? []);
  }

  async count(): Promise<number> {
    const rows = await this.db.select({ value: count() }).from(users);
    return Number(rows[0]?.value ?? 0);
  }
}
