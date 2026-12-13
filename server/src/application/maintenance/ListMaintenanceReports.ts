import type {
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListMaintenanceReports {
  constructor(private readonly maintenance: MaintenanceRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListMaintenanceFilter = {},
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<MaintenanceReport[]> {
    assertCanPerform(actorRole, "read", undefined, actorPermissions);
    return this.maintenance.list(filter);
  }
}
