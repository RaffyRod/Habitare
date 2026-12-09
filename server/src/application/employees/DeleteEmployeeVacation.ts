import type { AuditLogRepository } from "../../domain/audit.js";
import type { EmployeeRepository } from "../../domain/employee.js";
import type { EmployeeVacationRepository } from "../../domain/employeeVacation.js";
import { NotFoundError } from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

export type DeleteEmployeeVacationCommand = {
  id: string;
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

export class DeleteEmployeeVacation {
  constructor(
    private readonly vacations: EmployeeVacationRepository,
    private readonly employees: EmployeeRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: DeleteEmployeeVacationCommand): Promise<void> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    const existing = await this.vacations.findById(input.id);
    if (!existing) throw new NotFoundError("Vacaciones no encontradas");

    const ok = await this.vacations.delete(input.id);
    if (!ok) throw new NotFoundError("Vacaciones no encontradas");

    const employee = await this.employees.findById(existing.employeeId);
    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "delete",
      entityType: "employee_vacation",
      entityId: existing.id,
      summary: `Eliminó vacaciones de «${employee?.fullName ?? "empleado"}» · ${existing.startDate} → ${existing.endDate}`,
      metadata: {
        employeeId: existing.employeeId,
        startDate: existing.startDate,
        endDate: existing.endDate,
      },
    });
  }
}
