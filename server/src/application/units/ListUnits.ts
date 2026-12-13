import type { Unit, UnitRepository } from "../../domain/unit.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export type UnitListItem = Unit & {
  occupiedBy: string | null;
};

function aptKey(section: string, apartment: string): string {
  return `${section.trim().toUpperCase()}:${apartment.trim().toUpperCase()}`;
}

export class ListUnits {
  constructor(
    private readonly units: UnitRepository,
    private readonly tenants: TenantRepository,
  ) {}

  async execute(
    actorRole: UserRole,
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<UnitListItem[]> {
    assertCanPerform(actorRole, "read", undefined, actorPermissions);
    const [unitRows, tenantRows] = await Promise.all([
      this.units.list(),
      this.tenants.list(),
    ]);
    const occupied = new Map<string, string>();
    for (const tenant of tenantRows) {
      if (!tenant.isActive) continue;
      occupied.set(aptKey(tenant.section, tenant.apartment), tenant.fullName);
    }
    return unitRows.map((unit) => ({
      ...unit,
      occupiedBy: occupied.get(aptKey(unit.section, unit.apartment)) ?? null,
    }));
  }
}
