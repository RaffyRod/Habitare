import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import type {
  CreateUnitInput,
  Unit,
  UnitRepository,
  UpdateUnitInput,
} from "../../domain/unit.js";
import { UpdateUnit } from "./UpdateUnit.js";

class MemoryUnits implements UnitRepository {
  constructor(private readonly rows: Unit[]) {}
  async list() {
    return [...this.rows];
  }
  async findById(id: string) {
    return this.rows.find((u) => u.id === id) ?? null;
  }
  async findBySectionApartment(section: string, apartment: string) {
    return (
      this.rows.find(
        (u) => u.section === section && u.apartment === apartment,
      ) ?? null
    );
  }
  async create(_input: CreateUnitInput): Promise<Unit> {
    throw new Error("not used");
  }
  async update(id: string, input: UpdateUnitInput) {
    const idx = this.rows.findIndex((u) => u.id === id);
    if (idx < 0) return null;
    const current = this.rows[idx]!;
    const next: Unit = {
      ...current,
      section: input.section ?? current.section,
      apartment: input.apartment ?? current.apartment,
      notes: input.notes !== undefined ? input.notes : current.notes,
      isActive:
        input.isActive !== undefined ? input.isActive : current.isActive,
      updatedAt: new Date(),
    };
    this.rows[idx] = next;
    return next;
  }
  async delete(id: string) {
    const before = this.rows.length;
    this.rows = this.rows.filter((u) => u.id !== id);
    return this.rows.length < before;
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

const unit: Unit = {
  id: "u1",
  section: "A",
  apartment: "1A",
  notes: null,
  isActive: true,
  createdAt: new Date(),
  updatedAt: new Date(),
};

describe("UpdateUnit", () => {
  it("allows admin to edit existing unit", async () => {
    const audit = new MemoryAudit();
    const useCase = new UpdateUnit(new MemoryUnits([{ ...unit }]), audit);
    const updated = await useCase.execute({
      id: "u1",
      notes: "Remodelado",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(updated.notes).toBe("Remodelado");
    expect(audit.entries[0]?.action).toBe("update");
  });

  it("allows edit when HTTP already authorized the actor", async () => {
    const useCase = new UpdateUnit(
      new MemoryUnits([{ ...unit }]),
      new MemoryAudit(),
    );
    const updated = await useCase.execute({
      id: "u1",
      notes: "X",
      actorRole: "subadmin",
      actorUserId: "s1",
      actorUsername: "sub",
    });
    expect(updated.notes).toBe("X");
  });
});
