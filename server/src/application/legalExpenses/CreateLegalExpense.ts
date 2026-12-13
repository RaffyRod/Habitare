import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  CreateLegalExpenseInput,
  LegalExpense,
  LegalExpenseKind,
  LegalExpenseRepository,
  LegalExpenseStatus,
} from "../../domain/legalExpense.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertCanPerform } from "../../domain/permissions.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { UserRole } from "../../domain/user.js";
import {
  notifyMoneyMove,
  periodFromIsoDate,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

const KINDS: LegalExpenseKind[] = [
  "abogado",
  "notario",
  "demanda",
  "alguacil",
  "otro",
];
const STATUSES: LegalExpenseStatus[] = [
  "abierto",
  "en_proceso",
  "pagado",
  "cerrado",
];

const KIND_LABEL: Record<LegalExpenseKind, string> = {
  abogado: "Abogado",
  notario: "Notario",
  demanda: "Demanda",
  alguacil: "Traslado / alguacil",
  otro: "Otro",
};

export type CreateLegalExpenseCommand = CreateLegalExpenseInput & {
  actorRole: UserRole;
  actorPermissions?: readonly PermissionKey[] | null;
  actorUserId: string;
  actorUsername: string;
};

export class CreateLegalExpense {
  constructor(
    private readonly legalExpenses: LegalExpenseRepository,
    private readonly tenants: TenantRepository,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: CreateLegalExpenseCommand): Promise<LegalExpense> {
    assertCanPerform(
      input.actorRole,
      "create",
      undefined,
      input.actorPermissions,
    );

    const detail = input.detail.trim();
    if (!detail) {
      throw new ValidationError("Detalle del gasto es obligatorio");
    }
    if (!KINDS.includes(input.kind)) {
      throw new ValidationError("Tipo de gasto legal inválido");
    }
    if (input.amount < 0) {
      throw new ValidationError("El monto no puede ser negativo");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
      throw new ValidationError("Fecha inválida");
    }
    if (input.status && !STATUSES.includes(input.status)) {
      throw new ValidationError("Estado inválido");
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    const expense = await this.legalExpenses.create({
      tenantId: input.tenantId,
      kind: input.kind,
      detail,
      notes: input.notes?.trim() || null,
      amount: input.amount,
      expenseDate: input.expenseDate,
      status: input.status ?? "abierto",
      createdByUserId: input.actorUserId,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "legal_expense",
      entityId: expense.id,
      summary: `Registró gasto legal «${detail}» · ${tenant.fullName} (${tenant.apartment}) · ${KIND_LABEL[expense.kind]} · RD$ ${expense.amount}`,
      metadata: {
        tenantId: expense.tenantId,
        kind: expense.kind,
        amount: expense.amount,
        status: expense.status,
      },
    });

    const period = periodFromIsoDate(expense.expenseDate);
    if (period) {
      await notifyMoneyMove(this.afterMoneyMove, period.year, period.month);
    }

    return expense;
  }
}
