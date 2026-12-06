import type { PermissionKey } from "./permissionCatalog.js";

export type UserRole = "admin" | "subadmin" | "operator";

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
