import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  CreateMaintenanceReportInput,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { UserRole } from "../../domain/user.js";
import {
  maintenanceLedgerMonth,
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type CreateMaintenanceReportCommand = CreateMaintenanceReportInput & {
  actorRole: UserRole;
  actorPermissions?: readonly PermissionKey[] | null;
  actorUserId: string;
  actorUsername: string;
};

export class CreateMaintenanceReport {
  constructor(
    private readonly maintenance: MaintenanceRepository,
    private readonly tenants: TenantRepository,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(
    input: CreateMaintenanceReportCommand,
  ): Promise<MaintenanceReport> {
    assertCanPerform(
      input.actorRole,
      "create",
      undefined,
      input.actorPermissions,
    );

    const title = input.title.trim();
    if (!title) {
      throw new ValidationError("Título del reporte es obligatorio");
    }
    if (input.cost < 0) {
      throw new ValidationError("El costo no puede ser negativo");
    }
    if (
      !Number.isInteger(input.periodYear) ||
      input.periodYear < 2000 ||
      input.periodYear > 2100
    ) {
      throw new ValidationError("Año de periodo inválido");
    }
    if (!input.performedOn) {
      throw new ValidationError("Fecha de realización es obligatoria");
    }

    if (input.periodKind === "month" || input.periodKind === "week") {
      const month = input.periodMonth ?? null;
      if (
        month === null ||
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12
      ) {
        throw new ValidationError("Mes de periodo es obligatorio (1–12)");
      }
    }

    if (input.periodKind === "week") {
      const week = input.periodWeek ?? null;
      if (week === null || !Number.isInteger(week) || week < 1 || week > 53) {
        throw new ValidationError("Semana de periodo es obligatoria (1–53)");
      }
    }

    let section = input.section?.trim().toUpperCase() || null;
    let apartment = input.apartment?.trim().toUpperCase() || null;
    let areaName = input.areaName?.trim() || null;
    let tenantId = input.tenantId ?? null;

    if (input.scope === "apartment") {
      if (!section || !apartment) {
        throw new ValidationError(
          "Sección y apartamento son obligatorios para alcance por apto",
        );
      }
      areaName = null;
      tenantId = null;
    } else if (input.scope === "area") {
      if (!areaName) {
        throw new ValidationError("Nombre de área es obligatorio");
      }
      section = null;
      apartment = null;
      tenantId = null;
    } else if (input.scope === "infrastructure") {
      if (!areaName) {
        throw new ValidationError("Nombre de infraestructura es obligatorio");
      }
      section = null;
      apartment = null;
      tenantId = null;
    } else if (input.scope === "tenant") {
      if (!tenantId) {
        throw new ValidationError("Inquilino es obligatorio");
      }
      const tenant = await this.tenants.findById(tenantId);
      if (!tenant) {
        throw new NotFoundError("Inquilino no encontrado");
      }
      section = tenant.section;
      apartment = tenant.apartment;
      areaName = null;
    }

    const report = await this.maintenance.create({
      title,
      description: input.description?.trim() || null,
      cost: input.cost,
      scope: input.scope,
      section,
      apartment,
      areaName,
      tenantId,
      periodKind: input.periodKind,
      periodYear: input.periodYear,
      periodMonth:
        input.periodKind === "year" ? null : (input.periodMonth ?? null),
      periodWeek:
        input.periodKind === "week" ? (input.periodWeek ?? null) : null,
      performedOn: input.performedOn,
      status: input.status ?? "todo",
      category: input.category ?? "general",
      boardOrder: input.boardOrder ?? Date.now() % 1_000_000,
      createdByUserId: input.actorUserId,
    });

    const where =
      report.scope === "area"
        ? `área ${report.areaName}`
        : report.scope === "infrastructure"
          ? `infraestructura ${report.areaName}`
          : report.scope === "tenant"
            ? `inquilino ${report.apartment}`
            : `apto ${report.apartment}`;

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "maintenance",
      entityId: report.id,
      summary: `Registró mantenimiento «${report.title}» · ${where} · RD$ ${report.cost}`,
      metadata: {
        scope: report.scope,
        periodKind: report.periodKind,
        periodYear: report.periodYear,
        cost: report.cost,
        status: report.status,
        category: report.category,
      },
    });

    await this.maintenance.addEvent({
      maintenanceId: report.id,
      eventType: "created",
      summary: `Incidente creado · ${report.status} · ${report.category} · ${where}`,
      toValue: report.status,
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
    });

    await notifyMoneyMove(
      this.afterMoneyMove,
      report.periodYear,
      maintenanceLedgerMonth(report),
    );

    return report;
  }
}
