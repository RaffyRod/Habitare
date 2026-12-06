export type WorkGroup = {
  id: string;
  name: string;
  slug: string;
  description: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type WorkGroupMembership = {
  id: string;
  groupId: string;
  userId: string;
  assignedByUserId: string | null;
  assignedAt: Date;
};

export type WorkGroupWithMembers = WorkGroup & {
  memberUserIds: string[];
};

export type CreateWorkGroupInput = {
  name: string;
  slug?: string;
  description?: string | null;
};

export type AssignUserToGroupInput = {
  groupId: string;
  userId: string;
  assignedByUserId: string;
};

/** Port — work groups and memberships. */
export interface WorkGroupRepository {
  list(): Promise<WorkGroup[]>;
  findById(id: string): Promise<WorkGroup | null>;
  findBySlug(slug: string): Promise<WorkGroup | null>;
  create(input: CreateWorkGroupInput): Promise<WorkGroup>;
  listMemberIds(groupId: string): Promise<string[]>;
  listGroupsForUser(userId: string): Promise<WorkGroup[]>;
  assignUser(input: AssignUserToGroupInput): Promise<WorkGroupMembership>;
  isMember(groupId: string, userId: string): Promise<boolean>;
}

export function slugifyGroupName(name: string): string {
  return name
    .trim()
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
}
