export type LegalExpenseKind =
  "abogado" | "notario" | "demanda" | "alguacil" | "otro";

export type LegalExpenseStatus =
  "abierto" | "en_proceso" | "pagado" | "cerrado";

export type LegalExpense = {
  id: string;
  tenantId: string;
  kind: LegalExpenseKind;
  detail: string;
  notes: string | null;
  amount: number;
  expenseDate: string;
  status: LegalExpenseStatus;
  createdByUserId: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateLegalExpenseInput = {
  tenantId: string;
  kind: LegalExpenseKind;
  detail: string;
  notes?: string | null;
  amount: number;
  expenseDate: string;
  status?: LegalExpenseStatus;
  createdByUserId?: string | null;
};

export type UpdateLegalExpenseInput = {
  tenantId?: string;
  kind?: LegalExpenseKind;
  detail?: string;
  notes?: string | null;
  amount?: number;
  expenseDate?: string;
  status?: LegalExpenseStatus;
};

export type ListLegalExpensesFilter = {
  tenantId?: string;
  status?: LegalExpenseStatus;
  kind?: LegalExpenseKind;
  year?: number;
  month?: number;
  limit?: number;
};

/** Port — legal expenses tied to a tenant. */
export interface LegalExpenseRepository {
  create(input: CreateLegalExpenseInput): Promise<LegalExpense>;
  update(
    id: string,
    input: UpdateLegalExpenseInput,
  ): Promise<LegalExpense | null>;
  findById(id: string): Promise<LegalExpense | null>;
  list(filter?: ListLegalExpensesFilter): Promise<LegalExpense[]>;
  delete(id: string): Promise<boolean>;
}
