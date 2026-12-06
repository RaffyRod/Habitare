import { and, eq } from "drizzle-orm";
import type {
  AssignUserToGroupInput,
  CreateWorkGroupInput,
  WorkGroup,
  WorkGroupMembership,
  WorkGroupRepository,
} from "../../domain/workGroup.js";
import { slugifyGroupName } from "../../domain/workGroup.js";
import type { Db } from "./client.js";
import { userWorkGroups, workGroups } from "./schema.js";

function toGroup(row: typeof workGroups.$inferSelect): WorkGroup {
  return {
    id: row.id,
    name: row.name,
    slug: row.slug,
    description: row.description,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function toMembership(
  row: typeof userWorkGroups.$inferSelect,
): WorkGroupMembership {
  return {
    id: row.id,
    groupId: row.groupId,
    userId: row.userId,
    assignedByUserId: row.assignedByUserId,
    assignedAt: row.assignedAt,
  };
}

export class PostgresWorkGroupRepository implements WorkGroupRepository {
  constructor(private readonly db: Db["db"]) {}

  async list(): Promise<WorkGroup[]> {
    const rows = await this.db.select().from(workGroups);
    return rows.map(toGroup);
  }

  async findById(id: string): Promise<WorkGroup | null> {
    const rows = await this.db
      .select()
      .from(workGroups)
      .where(eq(workGroups.id, id))
      .limit(1);
    return rows[0] ? toGroup(rows[0]) : null;
  }

  async findBySlug(slug: string): Promise<WorkGroup | null> {
    const rows = await this.db
      .select()
      .from(workGroups)
      .where(eq(workGroups.slug, slug))
      .limit(1);
    return rows[0] ? toGroup(rows[0]) : null;
  }

  async create(input: CreateWorkGroupInput): Promise<WorkGroup> {
    const slug = input.slug?.trim() || slugifyGroupName(input.name);
    const rows = await this.db
      .insert(workGroups)
      .values({
        name: input.name.trim(),
        slug,
        description: input.description?.trim() || null,
      })
      .returning();
    return toGroup(rows[0]!);
  }

  async listMemberIds(groupId: string): Promise<string[]> {
    const rows = await this.db
      .select({ userId: userWorkGroups.userId })
      .from(userWorkGroups)
      .where(eq(userWorkGroups.groupId, groupId));
    return rows.map((r) => r.userId);
  }

  async listGroupsForUser(userId: string): Promise<WorkGroup[]> {
    const rows = await this.db
      .select({ group: workGroups })
      .from(userWorkGroups)
      .innerJoin(workGroups, eq(userWorkGroups.groupId, workGroups.id))
      .where(eq(userWorkGroups.userId, userId));
    return rows.map((r) => toGroup(r.group));
  }

  async assignUser(
    input: AssignUserToGroupInput,
  ): Promise<WorkGroupMembership> {
    const rows = await this.db
      .insert(userWorkGroups)
      .values({
        groupId: input.groupId,
        userId: input.userId,
        assignedByUserId: input.assignedByUserId,
      })
      .returning();
    return toMembership(rows[0]!);
  }

  async isMember(groupId: string, userId: string): Promise<boolean> {
    const rows = await this.db
      .select({ id: userWorkGroups.id })
      .from(userWorkGroups)
      .where(
        and(
          eq(userWorkGroups.groupId, groupId),
          eq(userWorkGroups.userId, userId),
        ),
      )
      .limit(1);
    return rows.length > 0;
  }
}
