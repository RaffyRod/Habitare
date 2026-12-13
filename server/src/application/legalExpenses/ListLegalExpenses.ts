import type {
  LegalExpense,
  LegalExpenseRepository,
  ListLegalExpensesFilter,
} from "../../domain/legalExpense.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListLegalExpenses {
  constructor(private readonly legalExpenses: LegalExpenseRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListLegalExpensesFilter = {},
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<LegalExpense[]> {
    assertCanPerform(actorRole, "read", undefined, actorPermissions);
    return this.legalExpenses.list(filter);
  }
}
