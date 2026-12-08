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
} from "../../domain/maintenance.js";
import { DeleteMaintenanceReport } from "./DeleteMaintenanceReport.js";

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
  async update() {
    return null;
  }
  async delete(id: string) {
    const idx = this.rows.findIndex((r) => r.id === id);
    if (idx < 0) return false;
    this.rows.splice(idx, 1);
    return true;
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

const existing: MaintenanceReport = {
  id: "m1",
  title: "Reparación",
  description: null,
  cost: 100,
  scope: "area",
  section: null,
  apartment: null,
  areaName: "Lobby",
  tenantId: null,
  periodKind: "month",
  periodYear: 2026,
  periodMonth: 12,
  periodWeek: null,
  performedOn: "2026-12-01",
  status: "todo",
  category: "general",
  boardOrder: 0,
  createdByUserId: "u1",
  createdByUsername: "admin",
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("DeleteMaintenanceReport", () => {
  it("allows admin to delete and audits", async () => {
    const store = new MemoryMaintenance([{ ...existing }]);
    const audit = new MemoryAudit();
    const useCase = new DeleteMaintenanceReport(store, audit);

    await useCase.execute({
      id: "m1",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });

    expect(await store.findById("m1")).toBeNull();
    expect(audit.entries[0]?.action).toBe("delete");
  });

  it("deletes when caller is already authorized at HTTP layer", async () => {
    const store = new MemoryMaintenance([{ ...existing }]);
    const useCase = new DeleteMaintenanceReport(store, new MemoryAudit());
    await useCase.execute({
      id: "m1",
      actorRole: "subadmin",
      actorUserId: "u1",
      actorUsername: "sub",
    });
    expect(await store.findById("m1")).toBeNull();
  });
});
