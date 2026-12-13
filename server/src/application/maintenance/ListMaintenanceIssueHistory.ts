import { NotFoundError } from "../../domain/errors.js";
import type {
  MaintenanceIssueEvent,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

/**
 * Timeline of events for one maintenance incident.
 */
export class ListMaintenanceIssueHistory {
  constructor(private readonly maintenance: MaintenanceRepository) {}

  async execute(
    actorRole: UserRole,
    maintenanceId: string,
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<MaintenanceIssueEvent[]> {
    assertCanPerform(actorRole, "read", undefined, actorPermissions);
    const report = await this.maintenance.findById(maintenanceId);
    if (!report) {
      throw new NotFoundError("Reporte de mantenimiento no encontrado");
    }
    return this.maintenance.listEvents(maintenanceId);
  }
}
