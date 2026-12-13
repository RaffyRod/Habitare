import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  MaintenanceCategory,
  MaintenanceReport,
  MaintenanceRepository,
  MaintenanceStatus,
  UpdateMaintenanceReportInput,
} from "../../domain/maintenance.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";
import {
  maintenanceLedgerMonth,
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

const STATUSES: MaintenanceStatus[] = [
  "todo",
  "in_progress",
  "done",
  "archived",
];
const CATEGORIES: MaintenanceCategory[] = [
  "plomeria",
  "electricidad",
  "pintura",
  "limpieza",
  "seguridad",
  "estructura",
  "general",
  "otro",
];

const STATUS_LABEL: Record<MaintenanceStatus, string> = {
  todo: "Por hacer",
  in_progress: "En progreso",
  done: "Finalizado",
  archived: "Archivado",
};

export type UpdateMaintenanceReportCommand = UpdateMaintenanceReportInput & {
  id: string;
  actorRole: UserRole;
  actorPermissions?: readonly PermissionKey[] | null;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Patch kanban fields and append issue history events.
 */
export class UpdateMaintenanceReport {
  constructor(
    private readonly maintenance: MaintenanceRepository,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(
    input: UpdateMaintenanceReportCommand,
  ): Promise<MaintenanceReport> {
    assertCanPerform(
      input.actorRole,
      "create",
      undefined,
      input.actorPermissions,
    );

    const existing = await this.maintenance.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Reporte de mantenimiento no encontrado");
    }

    const patch: UpdateMaintenanceReportInput = {};
    if (input.status !== undefined) {
      if (!STATUSES.includes(input.status)) {
        throw new ValidationError("Estado de tablero inválido");
      }
      patch.status = input.status;
    }
    if (input.category !== undefined) {
      if (!CATEGORIES.includes(input.category)) {
        throw new ValidationError("Categoría inválida");
      }
      patch.category = input.category;
    }
    if (input.boardOrder !== undefined) {
      if (!Number.isInteger(input.boardOrder)) {
        throw new ValidationError("Orden de tablero inválido");
      }
      patch.boardOrder = input.boardOrder;
    }
    if (input.title !== undefined) {
      const title = input.title.trim();
      if (!title) throw new ValidationError("Título es obligatorio");
      patch.title = title;
    }
    if (input.description !== undefined) {
      patch.description = input.description?.trim() || null;
    }
    if (input.cost !== undefined) {
      if (input.cost < 0) {
        throw new ValidationError("El costo no puede ser negativo");
      }
      patch.cost = input.cost;
    }

    if (Object.keys(patch).length === 0) {
      return existing;
    }

    const updated = await this.maintenance.update(input.id, patch);
    if (!updated) {
      throw new NotFoundError("Reporte de mantenimiento no encontrado");
    }

    if (patch.status && patch.status !== existing.status) {
      await this.maintenance.addEvent({
        maintenanceId: updated.id,
        eventType: "status_changed",
        summary: `Estado: ${STATUS_LABEL[existing.status]} → ${STATUS_LABEL[updated.status]}`,
        fromValue: existing.status,
        toValue: updated.status,
        actorUserId: input.actorUserId,
        actorUsername: input.actorUsername,
      });
    }
    if (patch.category && patch.category !== existing.category) {
      await this.maintenance.addEvent({
        maintenanceId: updated.id,
        eventType: "category_changed",
        summary: `Categoría: ${existing.category} → ${updated.category}`,
        fromValue: existing.category,
        toValue: updated.category,
        actorUserId: input.actorUserId,
        actorUsername: input.actorUsername,
      });
    }
    if (
      patch.title !== undefined ||
      patch.description !== undefined ||
      patch.cost !== undefined
    ) {
      await this.maintenance.addEvent({
        maintenanceId: updated.id,
        eventType: "updated",
        summary: `Datos del incidente actualizados`,
        actorUserId: input.actorUserId,
        actorUsername: input.actorUsername,
      });
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "maintenance",
      entityId: updated.id,
      summary: `Actualizó incidente «${updated.title}» · ${updated.status} · ${updated.category}`,
      metadata: { ...patch },
    });

    const costChanged = patch.cost !== undefined;
    const archivedChanged =
      patch.status === "archived" &&
      existing.status !== "archived" &&
      (existing.cost ?? 0) > 0;
    const unarchivedChanged =
      existing.status === "archived" &&
      patch.status !== undefined &&
      patch.status !== "archived" &&
      (updated.cost ?? 0) > 0;
    if (costChanged || archivedChanged || unarchivedChanged) {
      await notifyMoneyMove(
        this.afterMoneyMove,
        updated.periodYear,
        maintenanceLedgerMonth(updated),
      );
      if (
        existing.periodYear !== updated.periodYear ||
        maintenanceLedgerMonth(existing) !== maintenanceLedgerMonth(updated)
      ) {
        await notifyMoneyMove(
          this.afterMoneyMove,
          existing.periodYear,
          maintenanceLedgerMonth(existing),
        );
      }
    }

    return updated;
  }
}
