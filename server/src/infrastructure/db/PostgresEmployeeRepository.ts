import { desc, eq } from "drizzle-orm";
import type {
  CreateEmployeeInput,
  Employee,
  EmployeeRepository,
  ListEmployeesFilter,
  UpdateEmployeeInput,
} from "../../domain/employee.js";
import type { Db } from "./client.js";
import { employees } from "./schema.js";

function toEmployee(row: typeof employees.$inferSelect): Employee {
  return {
    id: row.id,
    fullName: row.fullName,
    roleTitle: row.roleTitle,
    salaryAmount: Number(row.salaryAmount),
    payFrequency: row.payFrequency,
    workSchedule: row.workSchedule,
    isActive: row.isActive,
    hiredOn: row.hiredOn,
    leftOn: row.leftOn,
    notes: row.notes,
    createdByUserId: row.createdByUserId,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

export class PostgresEmployeeRepository implements EmployeeRepository {
  constructor(private readonly db: Db["db"]) {}

  async create(input: CreateEmployeeInput): Promise<Employee> {
    const rows = await this.db
      .insert(employees)
      .values({
        fullName: input.fullName,
        roleTitle: input.roleTitle,
        salaryAmount: String(input.salaryAmount),
        payFrequency: input.payFrequency,
        workSchedule: input.workSchedule ?? "mon_fri",
        isActive: input.isActive ?? true,
        hiredOn: input.hiredOn,
        leftOn: input.leftOn ?? null,
        notes: input.notes ?? null,
        createdByUserId: input.createdByUserId ?? null,
      })
      .returning();
    return toEmployee(rows[0]!);
  }

  async update(
    id: string,
    input: UpdateEmployeeInput,
  ): Promise<Employee | null> {
    const patch: Partial<typeof employees.$inferInsert> = {
      updatedAt: new Date(),
    };
    if (input.fullName !== undefined) patch.fullName = input.fullName;
    if (input.roleTitle !== undefined) patch.roleTitle = input.roleTitle;
    if (input.salaryAmount !== undefined) {
      patch.salaryAmount = String(input.salaryAmount);
    }
    if (input.payFrequency !== undefined) {
      patch.payFrequency = input.payFrequency;
    }
    if (input.workSchedule !== undefined) {
      patch.workSchedule = input.workSchedule;
    }
    if (input.isActive !== undefined) patch.isActive = input.isActive;
    if (input.hiredOn !== undefined) patch.hiredOn = input.hiredOn;
    if (input.leftOn !== undefined) patch.leftOn = input.leftOn;
    if (input.notes !== undefined) patch.notes = input.notes;

    const rows = await this.db
      .update(employees)
      .set(patch)
      .where(eq(employees.id, id))
      .returning();
    return rows[0] ? toEmployee(rows[0]) : null;
  }

  async findById(id: string): Promise<Employee | null> {
    const rows = await this.db
      .select()
      .from(employees)
      .where(eq(employees.id, id))
      .limit(1);
    return rows[0] ? toEmployee(rows[0]) : null;
  }

  async list(filter: ListEmployeesFilter = {}): Promise<Employee[]> {
    const limit = Math.min(Math.max(filter.limit ?? 200, 1), 2000);
    const rows = filter.activeOnly
      ? await this.db
          .select()
          .from(employees)
          .where(eq(employees.isActive, true))
          .orderBy(desc(employees.updatedAt))
          .limit(limit)
      : await this.db
          .select()
          .from(employees)
          .orderBy(desc(employees.isActive), desc(employees.updatedAt))
          .limit(limit);
    return rows.map(toEmployee);
  }

  async delete(id: string): Promise<boolean> {
    const rows = await this.db
      .delete(employees)
      .where(eq(employees.id, id))
      .returning({ id: employees.id });
    return rows.length > 0;
  }
}
