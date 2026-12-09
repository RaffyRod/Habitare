import { and, asc, eq } from "drizzle-orm";
import type {
  CreateUnitInput,
  Unit,
  UnitRepository,
  UpdateUnitInput,
} from "../../domain/unit.js";
import type { Db } from "./client.js";
import { units } from "./schema.js";

function toUnit(row: typeof units.$inferSelect): Unit {
  return {
    id: row.id,
    section: row.section,
    apartment: row.apartment,
    notes: row.notes,
    isActive: row.isActive,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresUnitRepository implements UnitRepository {
  constructor(private readonly db: Db["db"]) {}

  async list(): Promise<Unit[]> {
    const rows = await this.db
      .select()
      .from(units)
      .orderBy(asc(units.section), asc(units.apartment));
    return rows.map(toUnit);
  }

  async findById(id: string): Promise<Unit | null> {
    const rows = await this.db
      .select()
      .from(units)
      .where(eq(units.id, id))
      .limit(1);
    return rows[0] ? toUnit(rows[0]) : null;
  }

  async findBySectionApartment(
    section: string,
    apartment: string,
  ): Promise<Unit | null> {
    const rows = await this.db
      .select()
      .from(units)
      .where(
        and(
          eq(units.section, section.toUpperCase()),
          eq(units.apartment, apartment.toUpperCase()),
        ),
      )
      .limit(1);
    return rows[0] ? toUnit(rows[0]) : null;
  }

  async create(input: CreateUnitInput): Promise<Unit> {
    const rows = await this.db
      .insert(units)
      .values({
        section: input.section.trim().toUpperCase(),
        apartment: input.apartment.trim().toUpperCase(),
        notes: input.notes?.trim() || null,
      })
      .returning();
    return toUnit(rows[0]!);
  }

  async update(id: string, input: UpdateUnitInput): Promise<Unit | null> {
    const rows = await this.db
      .update(units)
      .set({
        ...(input.section !== undefined
          ? { section: input.section.trim().toUpperCase() }
          : {}),
        ...(input.apartment !== undefined
          ? { apartment: input.apartment.trim().toUpperCase() }
          : {}),
        ...(input.notes !== undefined
          ? { notes: input.notes?.trim() || null }
          : {}),
        ...(input.isActive !== undefined ? { isActive: input.isActive } : {}),
        updatedAt: new Date(),
      })
      .where(eq(units.id, id))
      .returning();
    return rows[0] ? toUnit(rows[0]) : null;
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(units)
      .where(eq(units.id, id))
      .returning({ id: units.id });
    return rows.length > 0;
  }
}
