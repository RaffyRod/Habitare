import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  CreateEmployeeInput,
  Employee,
  EmployeeRepository,
  PayFrequency,
  WorkSchedule,
} from "../../domain/employee.js";
import { ValidationError } from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";
import { WORK_SCHEDULES } from "../../domain/workSchedule.js";
import {
  earliestPeriodFromIsoDates,
  notifyMoneyMoveRange,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

const FREQUENCIES: PayFrequency[] = ["monthly", "biweekly", "weekly"];
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function assertIsoDay(value: string, label: string): void {
  if (!ISO_DAY.test(value) || Number.isNaN(Date.parse(`${value}T12:00:00`))) {
    throw new ValidationError(`${label} inválida`);
  }
}

export type CreateEmployeeCommand = CreateEmployeeInput & {
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

export class CreateEmployee {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: CreateEmployeeCommand): Promise<Employee> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const fullName = input.fullName.trim();
    const roleTitle = input.roleTitle.trim();
    if (!fullName) throw new ValidationError("Nombre es obligatorio");
    if (!roleTitle) throw new ValidationError("Cargo es obligatorio");
    if (!FREQUENCIES.includes(input.payFrequency)) {
      throw new ValidationError("Frecuencia de pago inválida");
    }
    const workSchedule: WorkSchedule = input.workSchedule ?? "mon_fri";
    if (!WORK_SCHEDULES.includes(workSchedule)) {
      throw new ValidationError("Horario laboral inválido");
    }
    if (!Number.isFinite(input.salaryAmount) || input.salaryAmount < 0) {
      throw new ValidationError("El salario no puede ser negativo");
    }
    assertIsoDay(input.hiredOn, "Fecha de ingreso");
    const leftOn = input.leftOn?.trim() || null;
    if (leftOn) {
      assertIsoDay(leftOn, "Fecha de desvinculación");
      if (leftOn < input.hiredOn) {
        throw new ValidationError(
          "La desvinculación no puede ser anterior al ingreso",
        );
      }
    }
    const isActive = leftOn ? false : (input.isActive ?? true);

    const employee = await this.employees.create({
      fullName,
      roleTitle,
      salaryAmount: input.salaryAmount,
      payFrequency: input.payFrequency,
      workSchedule,
      isActive,
      hiredOn: input.hiredOn,
      leftOn,
      notes: input.notes?.trim() || null,
      createdByUserId: input.actorUserId,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "employee",
      entityId: employee.id,
      summary: `Registró empleado «${fullName}» · ${roleTitle} · RD$ ${employee.salaryAmount}`,
      metadata: {
        payFrequency: employee.payFrequency,
        workSchedule: employee.workSchedule,
        isActive: employee.isActive,
        salaryAmount: employee.salaryAmount,
        hiredOn: employee.hiredOn,
        leftOn: employee.leftOn,
      },
    });

    const start = earliestPeriodFromIsoDates([
      employee.hiredOn,
      employee.leftOn,
    ]);
    await notifyMoneyMoveRange(this.afterMoneyMove, start.year, start.month);

    return employee;
  }
}
