import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { ValidationError } from "../../domain/errors.js";
import type {
  CreateMaintenanceReportInput,
  ListMaintenanceFilter,
  MaintenanceReport,
  MaintenanceRepository,
} from "../../domain/maintenance.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import { CreateMaintenanceReport } from "./CreateMaintenanceReport.js";

const tenant: Tenant = {
  id: "t1",
  section: "A",
  apartment: "1A",
  fullName: "Frank Encarnacion Pérez",
  phone: null,
  email: null,
  rentAmount: 10000,
  paymentDay: 5,
  rentRecurrence: "monthly",
  billingMonth: null,
  rentStartsOn: null,
  contractExpiresOn: null,
  isActive: true,
  inactiveFrom: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

class MemoryMaintenance implements MaintenanceRepository {
  readonly rows: MaintenanceReport[] = [];
  async create(input: CreateMaintenanceReportInput) {
    const report: MaintenanceReport = {
      id: crypto.randomUUID(),
      title: input.title,
      description: input.description ?? null,
      cost: input.cost,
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
      createdByUsername: null,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(report);
    return report;
  }
  async list(_filter?: ListMaintenanceFilter) {
    return this.rows;
  }
  async findById(id: string) {
    return this.rows.find((r) => r.id === id) ?? null;
  }
  async update(id: string, input: Partial<MaintenanceReport>) {
    const row = this.rows.find((r) => r.id === id);
    if (!row) return null;
    Object.assign(row, input, { updatedAt: new Date() });
    return row;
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

const tenants: TenantRepository = {
  list: async () => [tenant],
  findById: async (id) => (id === "t1" ? tenant : null),
  findBySectionApartment: async () => tenant,
  create: async () => tenant,
  update: async () => tenant,
  deactivate: async () => tenant,
  reactivate: async () => tenant,
};

describe("CreateMaintenanceReport", () => {
  it("saves apartment cost for a past month", async () => {
    const store = new MemoryMaintenance();
    const audit = new MemoryAudit();
    const useCase = new CreateMaintenanceReport(store, tenants, audit);

    const report = await useCase.execute({
      title: "Reparación tubería",
      cost: 3500,
      scope: "apartment",
      section: "a",
      apartment: "1a",
      periodKind: "month",
      periodYear: 2025,
      periodMonth: 11,
      performedOn: "2025-11-15",
      actorRole: "subadmin",
      actorPermissions: ["maintenance.create"],
      actorUserId: "u1",
      actorUsername: "lperez",
    });

    expect(report.apartment).toBe("1A");
    expect(report.section).toBe("A");
    expect(report.periodMonth).toBe(11);
    expect(audit.entries[0]?.entityType).toBe("maintenance");
  });

  it("saves area report by week", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    const report = await useCase.execute({
      title: "Pintura pasillo",
      cost: 8000,
      scope: "area",
      areaName: "Pasillo sección B",
      periodKind: "week",
      periodYear: 2026,
      periodMonth: 12,
      periodWeek: 49,
      performedOn: "2026-12-02",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(report.areaName).toBe("Pasillo sección B");
    expect(report.periodWeek).toBe(49);
  });

  it("saves infrastructure scope with name", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    const report = await useCase.execute({
      title: "Reparación techo",
      cost: 15000,
      scope: "infrastructure",
      areaName: "Techo principal",
      periodKind: "month",
      periodYear: 2026,
      periodMonth: 12,
      performedOn: "2026-12-06",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(report.scope).toBe("infrastructure");
    expect(report.areaName).toBe("Techo principal");
  });

  it("links tenant scope to apartment from tenant record", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    const report = await useCase.execute({
      title: "Cambio cerradura",
      cost: 1200,
      scope: "tenant",
      tenantId: "t1",
      periodKind: "year",
      periodYear: 2026,
      performedOn: "2026-06-01",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(report.apartment).toBe("1A");
    expect(report.periodMonth).toBeNull();
  });

  it("rejects week without week number", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        title: "X",
        cost: 1,
        scope: "area",
        areaName: "Lobby",
        periodKind: "week",
        periodYear: 2026,
        periodMonth: 12,
        performedOn: "2026-12-01",
        actorRole: "admin",
        actorUserId: "a1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});

describe("CreateMaintenanceReport validation", () => {
  it("allows subadmin to create", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        title: "OK",
        cost: 10,
        scope: "area",
        areaName: "Lobby",
        periodKind: "year",
        periodYear: 2026,
        performedOn: "2026-01-01",
        actorRole: "subadmin",
        actorPermissions: ["maintenance.create"],
        actorUserId: "u1",
        actorUsername: "sub",
      }),
    ).resolves.toBeTruthy();
  });

  it("does not allow empty title", async () => {
    const useCase = new CreateMaintenanceReport(
      new MemoryMaintenance(),
      tenants,
      new MemoryAudit(),
    );
    await expect(
      useCase.execute({
        title: "  ",
        cost: 10,
        scope: "area",
        areaName: "Lobby",
        periodKind: "year",
        periodYear: 2026,
        performedOn: "2026-01-01",
        actorRole: "admin",
        actorUserId: "a1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ValidationError);
  });
});
