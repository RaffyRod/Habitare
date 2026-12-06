import { describe, expect, it } from "vitest";
import { UnauthorizedError, ValidationError } from "../../domain/errors.js";
import type { PasswordHasher, TokenService } from "../../domain/security.js";
import type {
  CreateUserInput,
  User,
  UserRepository,
  UserWithSecrets,
} from "../../domain/user.js";
import { LoginUser } from "./LoginUser.js";

class MemoryUsers implements UserRepository {
  constructor(private readonly rows: UserWithSecrets[] = []) {}

  async findByUsername(username: string) {
    return (
      this.rows.find((u) => u.username === username.toLowerCase()) ?? null
    );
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

const hasher: PasswordHasher = {
  hash: async (plain) => `hash:${plain}`,
  verify: async (hash, plain) => hash === `hash:${plain}`,
};

const tokens: TokenService = {
  sign: async () => "token-abc",
  verify: async () => ({
    sub: "1",
    username: "admin",
    role: "admin",
  }),
};

describe("LoginUser", () => {
  const users = new MemoryUsers([
    {
      id: "1",
      username: "admin",
      displayName: "Mariel",
      email: null,
      role: "admin",
      isActive: true,
      permissions: [],
      passwordHash: "hash:admin123",
      createdAt: new Date(),
      updatedAt: new Date(),
    },
  ]);
  const useCase = new LoginUser(users, hasher, tokens);

  it("rejects empty credentials", async () => {
    await expect(useCase.execute({ username: "", password: "" })).rejects.toBeInstanceOf(
      ValidationError,
    );
  });

  it("rejects bad password", async () => {
    await expect(
      useCase.execute({ username: "admin", password: "nope" }),
    ).rejects.toBeInstanceOf(UnauthorizedError);
  });

  it("returns token on success", async () => {
    const session = await useCase.execute({
      username: "Admin",
      password: "admin123",
    });
    expect(session.token).toBe("token-abc");
    expect(session.user.username).toBe("admin");
  });
});
