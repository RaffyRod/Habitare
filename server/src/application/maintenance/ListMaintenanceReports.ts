import type {
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListMaintenanceReports {
  constructor(private readonly maintenance: MaintenanceRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListMaintenanceFilter = {},
  ): Promise<MaintenanceReport[]> {
    assertCanPerform(actorRole, "read");
    return this.maintenance.list(filter);
  }
}
