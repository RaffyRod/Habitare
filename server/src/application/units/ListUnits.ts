import type { Unit, UnitRepository } from "../../domain/unit.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListUnits {
  constructor(private readonly units: UnitRepository) {}

  async execute(actorRole: UserRole): Promise<Unit[]> {
    assertCanPerform(actorRole, "read");
    return this.units.list();
  }
}
