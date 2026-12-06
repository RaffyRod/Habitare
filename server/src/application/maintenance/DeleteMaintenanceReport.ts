import { NotFoundError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { MaintenanceRepository } from "../../domain/maintenance.js";
import type { UserRole } from "../../domain/user.js";

export type DeleteMaintenanceReportCommand = {
  id: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

export class DeleteMaintenanceReport {
  constructor(
    private readonly maintenance: MaintenanceRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: DeleteMaintenanceReportCommand): Promise<void> {
    const existing = await this.maintenance.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Reporte de mantenimiento no encontrado");
    }

    await this.maintenance.delete(input.id);

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "delete",
      entityType: "maintenance",
      entityId: existing.id,
      summary: `Eliminó mantenimiento «${existing.title}»`,
    });
  }
}
