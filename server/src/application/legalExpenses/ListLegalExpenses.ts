import type {
  LegalExpense,
  LegalExpenseRepository,
  ListLegalExpensesFilter,
} from "../../domain/legalExpense.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListLegalExpenses {
  constructor(private readonly legalExpenses: LegalExpenseRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListLegalExpensesFilter = {},
  ): Promise<LegalExpense[]> {
    assertCanPerform(actorRole, "read");
    return this.legalExpenses.list(filter);
  }
}
