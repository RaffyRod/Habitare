import { describe, expect, it } from "vitest";
import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";
import { ConflictError } from "../../domain/errors.js";
import type {
  CreateUnitInput,
  Unit,
  UnitRepository,
  UpdateUnitInput,
} from "../../domain/unit.js";
import { CreateUnit } from "./CreateUnit.js";

class MemoryUnits implements UnitRepository {
  constructor(private readonly rows: Unit[] = []) {}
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
  async create(input: CreateUnitInput) {
    const unit: Unit = {
      id: crypto.randomUUID(),
      section: input.section,
      apartment: input.apartment,
      notes: input.notes ?? null,
      isActive: true,
      createdAt: new Date(),
      updatedAt: new Date(),
    };
    this.rows.push(unit);
    return unit;
  }
  async update(_id: string, _input: UpdateUnitInput) {
    return null;
  }
  async delete(_id: string) {
    return false;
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

describe("CreateUnit", () => {
  it("adds a new apartment unit", async () => {
    const audit = new MemoryAudit();
    const useCase = new CreateUnit(new MemoryUnits(), audit);
    const unit = await useCase.execute({
      section: "d",
      apartment: "2d",
      notes: "Nuevo",
      actorRole: "admin",
      actorUserId: "a1",
      actorUsername: "admin",
    });
    expect(unit.section).toBe("D");
    expect(unit.apartment).toBe("2D");
    expect(audit.entries[0]?.entityType).toBe("unit");
  });

  it("rejects duplicate unit", async () => {
    const units = new MemoryUnits([
      {
        id: "u1",
        section: "A",
        apartment: "1A",
        notes: null,
        isActive: true,
        createdAt: new Date(),
        updatedAt: new Date(),
      },
    ]);
    const useCase = new CreateUnit(units, new MemoryAudit());
    await expect(
      useCase.execute({
        section: "A",
        apartment: "1A",
        actorRole: "admin",
        actorUserId: "a1",
        actorUsername: "admin",
      }),
    ).rejects.toBeInstanceOf(ConflictError);
  });

  it("allows subadmin to create units", async () => {
    const useCase = new CreateUnit(new MemoryUnits(), new MemoryAudit());
    await expect(
      useCase.execute({
        section: "E",
        apartment: "1E",
        actorRole: "subadmin",
        actorUserId: "s1",
        actorUsername: "sub",
      }),
    ).resolves.toMatchObject({ apartment: "1E" });
  });
});
