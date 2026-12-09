import type {
  EmployeeVacation,
  EmployeeVacationRepository,
  ListEmployeeVacationsFilter,
} from "../../domain/employeeVacation.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import type { UserRole } from "../../domain/user.js";

export class ListEmployeeVacations {
  constructor(private readonly vacations: EmployeeVacationRepository) {}

  async execute(
    actorRole: UserRole,
    actorPermissions: readonly PermissionKey[],
    filter: ListEmployeeVacationsFilter = {},
  ): Promise<EmployeeVacation[]> {
    assertCanManageUsers(actorRole, actorPermissions);
    return this.vacations.list(filter);
  }
}
