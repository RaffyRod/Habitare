import { UnauthorizedError, ValidationError } from "../../domain/errors.js";
import { effectivePermissions } from "../../domain/permissions.js";
import type {
  AuthenticatedSession,
  PasswordHasher,
  TokenService,
} from "../../domain/security.js";
import type { UserRepository } from "../../domain/user.js";

export type LoginInput = {
  username: string;
  password: string;
};

/**
 * Use case: authenticate local admin/operator.
 * Single Responsibility — only login orchestration.
 */
export class LoginUser {
  constructor(
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly tokens: TokenService,
  ) {}

  async execute(input: LoginInput): Promise<AuthenticatedSession> {
    const username = input.username.trim().toLowerCase();
    const password = input.password;

    if (!username || !password) {
      throw new ValidationError("Usuario y contraseña son obligatorios");
    }

    const found = await this.users.findByUsername(username);
    if (!found || !found.isActive) {
      throw new UnauthorizedError("Credenciales incorrectas");
    }

    const valid = await this.passwords.verify(found.passwordHash, password);
    if (!valid) {
      throw new UnauthorizedError("Credenciales incorrectas");
    }

    const token = await this.tokens.sign({
      sub: found.id,
      username: found.username,
      role: found.role,
    });

    return {
      token,
      user: {
        id: found.id,
        username: found.username,
        displayName: found.displayName,
        email: found.email,
        role: found.role,
        isActive: found.isActive,
        permissions: effectivePermissions(found.role, found.permissions),
        createdAt: found.createdAt.toISOString(),
        updatedAt: found.updatedAt.toISOString(),
      },
    };
  }
}
