import type {
  Employee,
  EmployeeRepository,
  ListEmployeesFilter,
} from "../../domain/employee.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";

export class ListEmployees {
  constructor(private readonly employees: EmployeeRepository) {}

  async execute(
    actorRole: UserRole,
    actorPermissions: readonly PermissionKey[],
    filter: ListEmployeesFilter = {},
  ): Promise<Employee[]> {
    assertCanManageUsers(actorRole, actorPermissions);
    return this.employees.list(filter);
  }
}
