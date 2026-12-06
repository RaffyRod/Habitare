import type { PermissionKey } from "./permissionCatalog.js";
import type { User, UserRole } from "./user.js";

/** Port — password hashing (open for Argon2 / future swap). */
export interface PasswordHasher {
  hash(plain: string): Promise<string>;
  verify(hash: string, plain: string): Promise<boolean>;
}

export type AuthTokenPayload = {
  sub: string;
  username: string;
  role: UserRole;
};

/** Port — token issuance/verification. */
export interface TokenService {
  sign(payload: AuthTokenPayload): Promise<string>;
  verify(token: string): Promise<AuthTokenPayload>;
}

export type AuthenticatedSession = {
  token: string;
  user: Omit<User, "createdAt" | "updatedAt" | "permissions"> & {
    permissions: PermissionKey[];
    createdAt: string;
    updatedAt: string;
  };
};
