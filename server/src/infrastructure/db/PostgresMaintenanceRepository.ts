import { and, desc, eq } from "drizzle-orm";
import type {
  CreateMaintenanceReportInput,
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { Db } from "./client.js";
import { maintenanceReports } from "./schema.js";

function toReport(
  row: typeof maintenanceReports.$inferSelect,
): MaintenanceReport {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    cost: Number(row.cost),
    scope: row.scope,
    section: row.section,
    apartment: row.apartment,
    areaName: row.areaName,
    tenantId: row.tenantId,
    periodKind: row.periodKind,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    periodWeek: row.periodWeek,
    performedOn: row.performedOn,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresMaintenanceRepository implements MaintenanceRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(
    input: CreateMaintenanceReportInput,
  ): Promise<MaintenanceReport> {
    const rows = await this.db
      .insert(maintenanceReports)
      .values({
        title: input.title,
        description: input.description ?? null,
        cost: String(input.cost),
        scope: input.scope,
        section: input.section ?? null,
        apartment: input.apartment ?? null,
        areaName: input.areaName ?? null,
        tenantId: input.tenantId ?? null,
        periodKind: input.periodKind,
        periodYear: input.periodYear,
        periodMonth: input.periodMonth ?? null,
        periodWeek: input.periodWeek ?? null,
        performedOn: input.performedOn,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toReport(rows[0]!);
  }

  async list(filter: ListMaintenanceFilter = {}): Promise<MaintenanceReport[]> {
    const limit = Math.min(Math.max(filter.limit ?? 200, 1), 500);
    const conditions = [];
    if (filter.scope) {
      conditions.push(eq(maintenanceReports.scope, filter.scope));
    }
    if (filter.tenantId) {
      conditions.push(eq(maintenanceReports.tenantId, filter.tenantId));
    }
    if (filter.periodYear) {
      conditions.push(eq(maintenanceReports.periodYear, filter.periodYear));
    }
    if (filter.periodMonth) {
      conditions.push(eq(maintenanceReports.periodMonth, filter.periodMonth));
    }
    if (filter.periodWeek) {
      conditions.push(eq(maintenanceReports.periodWeek, filter.periodWeek));
    }
    if (filter.periodKind) {
      conditions.push(eq(maintenanceReports.periodKind, filter.periodKind));
    }

    const query = this.db.select().from(maintenanceReports).$dynamic();
    const rows =
      conditions.length > 0
        ? await query
            .where(and(...conditions))
            .orderBy(desc(maintenanceReports.performedOn))
            .limit(limit)
        : await query
            .orderBy(desc(maintenanceReports.performedOn))
            .limit(limit);

    return rows.map(toReport);
  }

  async findById(id: string): Promise<MaintenanceReport | null> {
    const rows = await this.db
      .select()
      .from(maintenanceReports)
      .where(eq(maintenanceReports.id, id))
      .limit(1);
    return rows[0] ? toReport(rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(maintenanceReports)
      .where(eq(maintenanceReports.id, id))
      .returning({ id: maintenanceReports.id });
    return rows.length > 0;
  }
}
