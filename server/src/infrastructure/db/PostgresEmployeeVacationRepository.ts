import { and, desc, eq, gte, lte } from "drizzle-orm";
import type {
  CreateEmployeeVacationInput,
  EmployeeVacation,
  EmployeeVacationRepository,
  ListEmployeeVacationsFilter,
  UpdateEmployeeVacationInput,
} from "../../domain/employeeVacation.js";
import type { Db } from "./client.js";
import { employeeVacations } from "./schema.js";

function toVacation(
  row: typeof employeeVacations.$inferSelect,
): EmployeeVacation {
  return {
    id: row.id,
    employeeId: row.employeeId,
    startDate: row.startDate,
    endDate: row.endDate,
    notes: row.notes,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresEmployeeVacationRepository implements EmployeeVacationRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(input: CreateEmployeeVacationInput): Promise<EmployeeVacation> {
    const rows = await this.db
      .insert(employeeVacations)
      .values({
        employeeId: input.employeeId,
        startDate: input.startDate,
        endDate: input.endDate,
        notes: input.notes ?? null,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toVacation(rows[0]!);
  }

  async update(
    id: string,
    input: UpdateEmployeeVacationInput,
  ): Promise<EmployeeVacation | null> {
    const patch: Partial<typeof employeeVacations.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.startDate !== undefined) patch.startDate = input.startDate;
    if (input.endDate !== undefined) patch.endDate = input.endDate;
    if (input.notes !== undefined) patch.notes = input.notes;

    const rows = await this.db
      .update(employeeVacations)
      .set(patch)
      .where(eq(employeeVacations.id, id))
      .returning();
    return rows[0] ? toVacation(rows[0]) : null;
  }

  async findById(id: string): Promise<EmployeeVacation | null> {
    const rows = await this.db
      .select()
      .from(employeeVacations)
      .where(eq(employeeVacations.id, id))
      .limit(1);
    return rows[0] ? toVacation(rows[0]) : null;
  }

  async list(
    filter: ListEmployeeVacationsFilter = {},
  ): Promise<EmployeeVacation[]> {
    const limit = Math.min(Math.max(filter.limit ?? 500, 1), 5000);
    const conditions = [];
    if (filter.employeeId) {
      conditions.push(eq(employeeVacations.employeeId, filter.employeeId));
    }
    if (filter.year) {
      const start = `${filter.year}-01-01`;
      const end = `${filter.year}-12-31`;
      conditions.push(lte(employeeVacations.startDate, end));
      conditions.push(gte(employeeVacations.endDate, start));
    }
    const rows =
      conditions.length > 0
        ? await this.db
            .select()
            .from(employeeVacations)
            .where(and(...conditions))
            .orderBy(desc(employeeVacations.startDate))
            .limit(limit)
        : await this.db
            .select()
            .from(employeeVacations)
            .orderBy(desc(employeeVacations.startDate))
            .limit(limit);
    return rows.map(toVacation);
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(employeeVacations)
      .where(eq(employeeVacations.id, id))
      .returning({ id: employeeVacations.id });
    return rows.length > 0;
  }
}
