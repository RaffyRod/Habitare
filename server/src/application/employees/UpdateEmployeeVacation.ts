import type { AuditLogRepository } from "../../domain/audit.js";
import type { EmployeeRepository } from "../../domain/employee.js";
import type {
  EmployeeVacation,
  EmployeeVacationRepository,
  UpdateEmployeeVacationInput,
} from "../../domain/employeeVacation.js";
import { NotFoundError, ValidationError } from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type UpdateEmployeeVacationCommand = UpdateEmployeeVacationInput & {
  id: string;
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

export class UpdateEmployeeVacation {
  constructor(
    private readonly vacations: EmployeeVacationRepository,
    private readonly employees: EmployeeRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(
    input: UpdateEmployeeVacationCommand,
  ): Promise<EmployeeVacation> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const existing = await this.vacations.findById(input.id);
    if (!existing) throw new NotFoundError("Vacaciones no encontradas");

    const patch: UpdateEmployeeVacationInput = {};
    if (input.startDate !== undefined) {
      if (!ISO_DAY.test(input.startDate)) {
        throw new ValidationError("Fecha inicio inválida");
      }
      patch.startDate = input.startDate;
    }
    if (input.endDate !== undefined) {
      if (!ISO_DAY.test(input.endDate)) {
        throw new ValidationError("Fecha fin inválida");
      }
      patch.endDate = input.endDate;
    }
    if (input.notes !== undefined) {
      patch.notes = input.notes?.trim() || null;
    }

    const start = patch.startDate ?? existing.startDate;
    const end = patch.endDate ?? existing.endDate;
    if (end < start) {
      throw new ValidationError(
        "La fecha fin no puede ser anterior a la fecha inicio",
      );
    }

    const vacation = await this.vacations.update(input.id, patch);
    if (!vacation) throw new NotFoundError("Vacaciones no encontradas");

    const employee = await this.employees.findById(vacation.employeeId);
    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "employee_vacation",
      entityId: vacation.id,
      summary: `Actualizó vacaciones de «${employee?.fullName ?? "empleado"}» · ${vacation.startDate} → ${vacation.endDate}`,
      metadata: {
        employeeId: vacation.employeeId,
        startDate: vacation.startDate,
        endDate: vacation.endDate,
      },
    });

    return vacation;
  }
}
