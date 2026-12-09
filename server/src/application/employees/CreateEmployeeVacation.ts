import type { AuditLogRepository } from "../../domain/audit.js";
import type { EmployeeRepository } from "../../domain/employee.js";
import type {
  CreateEmployeeVacationInput,
  EmployeeVacation,
  EmployeeVacationRepository,
} from "../../domain/employeeVacation.js";
import { NotFoundError, ValidationError } from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type CreateEmployeeVacationCommand = CreateEmployeeVacationInput & {
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

export class CreateEmployeeVacation {
  constructor(
    private readonly vacations: EmployeeVacationRepository,
    private readonly employees: EmployeeRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(
    input: CreateEmployeeVacationCommand,
  ): Promise<EmployeeVacation> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    if (!ISO_DAY.test(input.startDate) || !ISO_DAY.test(input.endDate)) {
      throw new ValidationError("Fechas de vacaciones inválidas");
    }
    if (input.endDate < input.startDate) {
      throw new ValidationError(
        "La fecha fin no puede ser anterior a la fecha inicio",
      );
    }

    const employee = await this.employees.findById(input.employeeId);
    if (!employee) throw new NotFoundError("Empleado no encontrado");

    const vacation = await this.vacations.create({
      employeeId: input.employeeId,
      startDate: input.startDate,
      endDate: input.endDate,
      notes: input.notes?.trim() || null,
      createdByUserId: input.actorUserId,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "employee_vacation",
      entityId: vacation.id,
      summary: `Asignó vacaciones a «${employee.fullName}» · ${vacation.startDate} → ${vacation.endDate}`,
      metadata: {
        employeeId: employee.id,
        startDate: vacation.startDate,
        endDate: vacation.endDate,
      },
    });

    return vacation;
  }
}
