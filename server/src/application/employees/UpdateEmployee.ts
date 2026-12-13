import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  Employee,
  EmployeeRepository,
  PayFrequency,
  UpdateEmployeeInput,
} from "../../domain/employee.js";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import { WORK_SCHEDULES } from "../../domain/workSchedule.js";
import {
  earliestPeriodFromIsoDates,
  notifyMoneyMove,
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

function todayIso(): string {
  const n = new Date();
  return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, "0")}-${String(n.getDate()).padStart(2, "0")}`;
}

export type UpdateEmployeeCommand = UpdateEmployeeInput & {
  id: string;
  adminPassword?: string;
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

export class UpdateEmployee {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: UpdateEmployeeCommand): Promise<Employee> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const existing = await this.employees.findById(input.id);
    if (!existing) throw new NotFoundError("Empleado no encontrado");

    const patch: UpdateEmployeeInput = {};
    if (input.fullName !== undefined) {
      const fullName = input.fullName.trim();
      if (!fullName) throw new ValidationError("Nombre es obligatorio");
      patch.fullName = fullName;
    }
    if (input.roleTitle !== undefined) {
      const roleTitle = input.roleTitle.trim();
      if (!roleTitle) throw new ValidationError("Cargo es obligatorio");
      patch.roleTitle = roleTitle;
    }
    if (input.salaryAmount !== undefined) {
      if (!Number.isFinite(input.salaryAmount) || input.salaryAmount < 0) {
        throw new ValidationError("El salario no puede ser negativo");
      }
      patch.salaryAmount = input.salaryAmount;
    }
    if (input.payFrequency !== undefined) {
      if (!FREQUENCIES.includes(input.payFrequency)) {
        throw new ValidationError("Frecuencia de pago inválida");
      }
      patch.payFrequency = input.payFrequency;
    }
    if (input.workSchedule !== undefined) {
      if (!WORK_SCHEDULES.includes(input.workSchedule)) {
        throw new ValidationError("Horario laboral inválido");
      }
      patch.workSchedule = input.workSchedule;
    }
    if (input.hiredOn !== undefined) {
      assertIsoDay(input.hiredOn, "Fecha de ingreso");
      patch.hiredOn = input.hiredOn;
    }
    if (input.leftOn !== undefined) {
      const leftOn = input.leftOn?.trim() || null;
      if (leftOn) assertIsoDay(leftOn, "Fecha de desvinculación");
      patch.leftOn = leftOn;
    }
    if (input.notes !== undefined) {
      patch.notes = input.notes?.trim() || null;
    }
    if (input.isActive !== undefined) {
      patch.isActive = input.isActive;
      if (input.isActive === false && patch.leftOn === undefined) {
        patch.leftOn = existing.leftOn ?? todayIso();
      }
      if (input.isActive === true && patch.leftOn === undefined) {
        patch.leftOn = null;
      }
    }

    const hiredOn = patch.hiredOn ?? existing.hiredOn;
    const leftOn = patch.leftOn !== undefined ? patch.leftOn : existing.leftOn;
    if (leftOn && leftOn < hiredOn) {
      throw new ValidationError(
        "La desvinculación no puede ser anterior al ingreso",
      );
    }
    if (patch.leftOn !== undefined) {
      patch.isActive = patch.leftOn == null;
    }

    const leftOnChanging =
      patch.leftOn !== undefined && patch.leftOn !== existing.leftOn;
    const settingLeave =
      leftOnChanging && patch.leftOn != null && existing.leftOn == null;

    await this.assertActorPassword(
      input.actorUserId,
      input.actorUsername,
      input.adminPassword,
    );

    const employee = await this.employees.update(input.id, patch);
    if (!employee) throw new NotFoundError("Empleado no encontrado");

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: settingLeave ? "deactivate" : "update",
      entityType: "employee",
      entityId: employee.id,
      summary: settingLeave
        ? `Desvinculó empleado «${employee.fullName}» · ${employee.leftOn}`
        : `Actualizó empleado «${employee.fullName}» · ${employee.roleTitle}`,
      metadata: {
        payFrequency: employee.payFrequency,
        workSchedule: employee.workSchedule,
        isActive: employee.isActive,
        salaryAmount: employee.salaryAmount,
        hiredOn: employee.hiredOn,
        leftOn: employee.leftOn,
      },
    });

    const now = new Date();
    const employmentDatesChanged =
      (patch.hiredOn !== undefined && patch.hiredOn !== existing.hiredOn) ||
      (patch.leftOn !== undefined && patch.leftOn !== existing.leftOn);
    const salaryChanged =
      patch.salaryAmount !== undefined &&
      patch.salaryAmount !== existing.salaryAmount;
    const payFrequencyChanged =
      patch.payFrequency !== undefined &&
      patch.payFrequency !== existing.payFrequency;

    if (employmentDatesChanged || salaryChanged || payFrequencyChanged) {
      const start = earliestPeriodFromIsoDates(
        [existing.hiredOn, employee.hiredOn, existing.leftOn, employee.leftOn],
        now,
      );
      await notifyMoneyMoveRange(
        this.afterMoneyMove,
        start.year,
        start.month,
        now,
      );
    } else {
      await notifyMoneyMove(
        this.afterMoneyMove,
        now.getFullYear(),
        now.getMonth() + 1,
      );
    }

    return employee;
  }

  private async assertActorPassword(
    actorUserId: string,
    actorUsername: string,
    adminPassword: string | undefined,
  ): Promise<void> {
    if (!adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    const actor = await this.users.findByUsername(actorUsername);
    if (!actor || actor.id !== actorUserId) {
      throw new UnauthorizedError("Sesión inválida");
    }
    const passwordOk = await this.passwords.verify(
      actor.passwordHash,
      adminPassword,
    );
    if (!passwordOk) {
      throw new UnauthorizedError("Contraseña incorrecta");
    }
  }
}
