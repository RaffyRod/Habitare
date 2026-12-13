import type { AuditLogRepository } from "../../domain/audit.js";
import type { EmployeeRepository } from "../../domain/employee.js";
import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import {
  earliestPeriodFromIsoDates,
  notifyMoneyMoveRange,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type DeleteEmployeeCommand = {
  id: string;
  adminPassword: string;
  actorRole: UserRole;
  actorPermissions: readonly PermissionKey[];
  actorUserId: string;
  actorUsername: string;
};

/**
 * Hard-deletes an employee after confirming the actor password.
 */
export class DeleteEmployee {
  constructor(
    private readonly employees: EmployeeRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: DeleteEmployeeCommand): Promise<void> {
    assertCanManageUsers(input.actorRole, input.actorPermissions);

    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }

    const actor = await this.users.findByUsername(input.actorUsername);
    if (!actor || actor.id !== input.actorUserId) {
      throw new UnauthorizedError("Sesión inválida");
    }

    const passwordOk = await this.passwords.verify(
      actor.passwordHash,
      input.adminPassword,
    );
    if (!passwordOk) {
      throw new UnauthorizedError("Contraseña incorrecta");
    }

    const existing = await this.employees.findById(input.id);
    if (!existing) throw new NotFoundError("Empleado no encontrado");

    const ok = await this.employees.delete(input.id);
    if (!ok) throw new NotFoundError("Empleado no encontrado");

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "delete",
      entityType: "employee",
      entityId: existing.id,
      summary: `Eliminó empleado «${existing.fullName}» · ${existing.roleTitle}`,
      metadata: {
        salaryAmount: existing.salaryAmount,
        payFrequency: existing.payFrequency,
        workSchedule: existing.workSchedule,
        hiredOn: existing.hiredOn,
        leftOn: existing.leftOn,
        isActive: existing.isActive,
      },
    });

    const start = earliestPeriodFromIsoDates([
      existing.hiredOn,
      existing.leftOn,
    ]);
    await notifyMoneyMoveRange(this.afterMoneyMove, start.year, start.month);
  }
}
