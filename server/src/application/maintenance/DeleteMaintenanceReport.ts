import { NotFoundError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { MaintenanceRepository } from "../../domain/maintenance.js";
import type { UserRole } from "../../domain/user.js";
import {
  maintenanceLedgerMonth,
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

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
    private readonly afterMoneyMove?: AfterMoneyMove | null,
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

    if ((existing.cost ?? 0) > 0) {
      await notifyMoneyMove(
        this.afterMoneyMove,
        existing.periodYear,
        maintenanceLedgerMonth(existing),
      );
    }
  }
}
