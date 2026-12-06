import { assertCanManageUsers } from "../../domain/permissions.js";
import type { User, UserRepository, UserRole } from "../../domain/user.js";

export class ListUsers {
  constructor(private readonly users: UserRepository) {}

  async execute(actorRole: UserRole): Promise<User[]> {
    assertCanManageUsers(actorRole);
    return this.users.list();
  }
}
