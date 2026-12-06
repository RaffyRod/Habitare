import { NotFoundError } from "../../domain/errors.js";
import type {
  MaintenanceIssueEvent,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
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
  ): Promise<MaintenanceIssueEvent[]> {
    assertCanPerform(actorRole, "read");
    const report = await this.maintenance.findById(maintenanceId);
    if (!report) {
      throw new NotFoundError("Reporte de mantenimiento no encontrado");
    }
    return this.maintenance.listEvents(maintenanceId);
  }
}
