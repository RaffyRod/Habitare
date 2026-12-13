import type { PermissionKey } from "./permissionCatalog.js";

export type UserRole = "super_admin" | "admin" | "subadmin" | "operator";

const ROLE_RANK: Record<UserRole, number> = {
  operator: 0,
  subadmin: 1,
  admin: 2,
  super_admin: 3,
};

/** Full app access (bypasses page grants). */
export function isPrivilegedAdmin(role: UserRole | null | undefined): boolean {
  return role === "super_admin" || role === "admin";
}

export function isSuperAdmin(role: UserRole | null | undefined): boolean {
  return role === "super_admin";
}

/** Higher privilege wins (used to avoid restore demoting the actor). */
export function maxUserRole(a: UserRole, b: UserRole): UserRole {
  return ROLE_RANK[a] >= ROLE_RANK[b] ? a : b;
}

export function isUserRole(value: unknown): value is UserRole {
  return (
    value === "super_admin" ||
    value === "admin" ||
    value === "subadmin" ||
    value === "operator"
  );
}

export type User = {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole;
  isActive: boolean;
  /** Explicit grants; admin role implies all regardless of this list. */
  permissions: PermissionKey[];
  createdAt: Date;
  updatedAt: Date;
};

export type UserWithSecrets = User & {
  passwordHash: string;
};

export type CreateUserInput = {
  username: string;
  displayName: string;
  email?: string | null;
  role: UserRole;
  password: string;
};

export type UpdateUserProfileInput = {
  username?: string;
  displayName?: string;
  email?: string | null;
  passwordHash?: string;
};

/** Port — Persistence for users (Dependency Inversion). */
export interface UserRepository {
  findByUsername(username: string): Promise<UserWithSecrets | null>;
  findById(id: string): Promise<User | null>;
  findByIdWithSecrets(id: string): Promise<UserWithSecrets | null>;
  list(): Promise<User[]>;
  create(input: CreateUserInput & { passwordHash: string }): Promise<User>;
  updateProfile(
    id: string,
    input: UpdateUserProfileInput,
  ): Promise<User | null>;
  count(): Promise<number>;
}
