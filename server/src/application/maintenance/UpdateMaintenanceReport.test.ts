import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import type {
  CreateMaintenanceReportInput,
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
  UpdateMaintenanceReportInput,
} from "../../domain/maintenance.js";
import { UpdateMaintenanceReport } from "./UpdateMaintenanceReport.js";

class MemoryMaintenance implements MaintenanceRepository {
  constructor(private readonly rows: MaintenanceReport[]) {}
  async create(
    _input: CreateMaintenanceReportInput,
  ): Promise<MaintenanceReport> {
    throw new Error("not used");
  }
  async list(_filter?: ListMaintenanceFilter) {
    return this.rows;
  }
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async update(id: string, input: UpdateMaintenanceReportInput) {
    const idx = this.rows.findIndex((r) => r.id === id);
    if (idx < 0) return null;
    const next = { ...this.rows[idx]!, ...input, updatedAt: new Date() };
    this.rows[idx] = next;
    return next;
  }
  async delete() {
    return false;
  }
  async addEvent(input: {
    maintenanceId: string;
    eventType:
      "created" | "status_changed" | "category_changed" | "updated" | "note";
    summary: string;
    fromValue?: string | null;
    toValue?: string | null;
    actorUserId?: string | null;
    actorUsername?: string | null;
  }) {
    return {
      id: crypto.randomUUID(),
      maintenanceId: input.maintenanceId,
      eventType: input.eventType,
      summary: input.summary,
      fromValue: input.fromValue ?? null,
      toValue: input.toValue ?? null,
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      createdAt: new Date(),
    };
  }
  async listEvents() {
    return [];
  }
}

class MemoryAudit implements AuditLogRepository {
  readonly entries: AuditLogEntry[] = [];
  async create(input: CreateAuditLogInput) {
    const entry: AuditLogEntry = {
      id: crypto.randomUUID(),
      actorUserId: input.actorUserId ?? null,
      actorUsername: input.actorUsername ?? null,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId ?? null,
      summary: input.summary,
      metadata: input.metadata ?? null,
      createdAt: new Date(),
    };
    this.entries.push(entry);
    return entry;
  }
  async list() {
    return this.entries;
  }
}

const base: MaintenanceReport = {
  id: "m1",
  title: "Reparación",
  description: null,
  cost: 250,
  scope: "area",
  section: null,
  apartment: null,
  areaName: "Lobby",
  tenantId: null,
  periodKind: "month",
  periodYear: 2026,
  periodMonth: 11,
  periodWeek: null,
  performedOn: "2026-11-10",
  status: "done",
  category: "general",
  boardOrder: 0,
  createdByUserId: "u1",
  createdByUsername: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("UpdateMaintenanceReport", () => {
  it("refreshes ganancias when archiving a report with cost", async () => {
    const moves: Array<{ y: number; m: number }> = [];
    const useCase = new UpdateMaintenanceReport(
      new MemoryMaintenance([{ ...base }]),
      new MemoryAudit(),
      async (year, month) => {
        moves.push({ y: year, m: month });
      },
    );

    await useCase.execute({
      id: "m1",
      status: "archived",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });

    expect(moves).toEqual([{ y: 2026, m: 11 }]);
  });
});
