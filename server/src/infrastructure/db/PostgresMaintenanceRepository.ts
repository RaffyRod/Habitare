import { and, asc, desc, eq } from "drizzle-orm";
import type {
  CreateMaintenanceIssueEventInput,
  CreateMaintenanceReportInput,
  ListMaintenanceFilter,
  MaintenanceIssueEvent,
  MaintenanceReport,
  MaintenanceRepository,
  UpdateMaintenanceReportInput,
} from "../../domain/maintenance.js";
import type { Db } from "./client.js";
import { maintenanceIssueEvents, maintenanceReports, users } from "./schema.js";

function toReport(
  row: typeof maintenanceReports.$inferSelect,
  createdByUsername: string | null = null,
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
    status: row.status,
    category: row.category as MaintenanceReport["category"],
    boardOrder: row.boardOrder,
    createdByUserId: row.createdByUserId,
    createdByUsername,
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
        status: input.status ?? "todo",
        category: input.category ?? "general",
        boardOrder: input.boardOrder ?? 0,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toReport(rows[0]!);
  }

  async list(filter: ListMaintenanceFilter = {}): Promise<MaintenanceReport[]> {
    const limit = Math.min(Math.max(filter.limit ?? 200, 1), 5000);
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
    if (filter.status) {
      conditions.push(eq(maintenanceReports.status, filter.status));
    }
    if (filter.category) {
      conditions.push(eq(maintenanceReports.category, filter.category));
    }

    const query = this.db
      .select({
        report: maintenanceReports,
        createdByUsername: users.username,
      })
      .from(maintenanceReports)
      .leftJoin(users, eq(maintenanceReports.createdByUserId, users.id))
      .$dynamic();
    const rows =
      conditions.length > 0
        ? await query
            .where(and(...conditions))
            .orderBy(
              asc(maintenanceReports.boardOrder),
              desc(maintenanceReports.performedOn),
            )
            .limit(limit)
        : await query
            .orderBy(
              asc(maintenanceReports.boardOrder),
              desc(maintenanceReports.performedOn),
            )
            .limit(limit);

    return rows.map((row) =>
      toReport(row.report, row.createdByUsername ?? null),
    );
  }

  async findById(id: string): Promise<MaintenanceReport | null> {
    const rows = await this.db
      .select()
      .from(maintenanceReports)
      .where(eq(maintenanceReports.id, id))
      .limit(1);
    return rows[0] ? toReport(rows[0]) : null;
  }

  async update(
    id: string,
    input: UpdateMaintenanceReportInput,
  ): Promise<MaintenanceReport | null> {
    const values: Partial<typeof maintenanceReports.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.status !== undefined) values.status = input.status;
    if (input.category !== undefined) values.category = input.category;
    if (input.boardOrder !== undefined) values.boardOrder = input.boardOrder;
    if (input.title !== undefined) values.title = input.title;
    if (input.description !== undefined) values.description = input.description;
    if (input.cost !== undefined) values.cost = String(input.cost);

    const rows = await this.db
      .update(maintenanceReports)
      .set(values)
      .where(eq(maintenanceReports.id, id))
      .returning();
    return rows[0] ? toReport(rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(maintenanceReports)
      .where(eq(maintenanceReports.id, id))
      .returning({ id: maintenanceReports.id });
    return rows.length > 0;
  }

  async addEvent(
    input: CreateMaintenanceIssueEventInput,
  ): Promise<MaintenanceIssueEvent> {
    const rows = await this.db
      .insert(maintenanceIssueEvents)
      .values({
        maintenanceId: input.maintenanceId,
        eventType: input.eventType,
        summary: input.summary,
        fromValue: input.fromValue ?? null,
        toValue: input.toValue ?? null,
        actorUserId: input.actorUserId ?? null,
        actorUsername: input.actorUsername ?? null,
      })
      .returning();
    const row = rows[0]!;
    return {
      id: row.id,
      maintenanceId: row.maintenanceId,
      eventType: row.eventType as MaintenanceIssueEvent["eventType"],
      summary: row.summary,
      fromValue: row.fromValue,
      toValue: row.toValue,
      actorUserId: row.actorUserId,
      actorUsername: row.actorUsername,
      createdAt: row.createdAt,
    };
  }

  async listEvents(maintenanceId: string): Promise<MaintenanceIssueEvent[]> {
    const rows = await this.db
      .select()
      .from(maintenanceIssueEvents)
      .where(eq(maintenanceIssueEvents.maintenanceId, maintenanceId))
      .orderBy(desc(maintenanceIssueEvents.createdAt));
    return rows.map((row) => ({
      id: row.id,
      maintenanceId: row.maintenanceId,
      eventType: row.eventType as MaintenanceIssueEvent["eventType"],
      summary: row.summary,
      fromValue: row.fromValue,
      toValue: row.toValue,
      actorUserId: row.actorUserId,
      actorUsername: row.actorUsername,
      createdAt: row.createdAt,
    }));
  }
}
