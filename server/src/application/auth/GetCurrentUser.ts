import { UnauthorizedError } from "../../domain/errors.js";
import type { User } from "../../domain/user.js";
import type { UserRepository } from "../../domain/user.js";

export class GetCurrentUser {
  constructor(private readonly users: UserRepository) {}

  async execute(userId: string): Promise<User> {
    const user = await this.users.findById(userId);
    if (!user || !user.isActive) {
      throw new UnauthorizedError("Sesión inválida");
    }
    return user;
  }
}
