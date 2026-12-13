import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type {
  LegalExpense,
  LegalExpenseKind,
  LegalExpenseRepository,
  LegalExpenseStatus,
  UpdateLegalExpenseInput,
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

export type UpdateLegalExpenseCommand = UpdateLegalExpenseInput & {
  id: string;
  actorRole: UserRole;
  actorPermissions?: readonly PermissionKey[] | null;
  actorUserId: string;
  actorUsername: string;
};

export class UpdateLegalExpense {
  constructor(
    private readonly legalExpenses: LegalExpenseRepository,
    private readonly tenants: TenantRepository,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: UpdateLegalExpenseCommand): Promise<LegalExpense> {
    assertCanPerform(
      input.actorRole,
      "create",
      undefined,
      input.actorPermissions,
    );

    const existing = await this.legalExpenses.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Gasto legal no encontrado");
    }

    const patch: UpdateLegalExpenseInput = {};
    if (input.tenantId !== undefined) {
      const tenant = await this.tenants.findById(input.tenantId);
      if (!tenant) throw new NotFoundError("Inquilino no encontrado");
      patch.tenantId = input.tenantId;
    }
    if (input.kind !== undefined) {
      if (!KINDS.includes(input.kind)) {
        throw new ValidationError("Tipo de gasto legal inválido");
      }
      patch.kind = input.kind;
    }
    if (input.detail !== undefined) {
      const detail = input.detail.trim();
      if (!detail)
        throw new ValidationError("Detalle del gasto es obligatorio");
      patch.detail = detail;
    }
    if (input.notes !== undefined) {
      patch.notes = input.notes?.trim() || null;
    }
    if (input.amount !== undefined) {
      if (input.amount < 0) {
        throw new ValidationError("El monto no puede ser negativo");
      }
      patch.amount = input.amount;
    }
    if (input.expenseDate !== undefined) {
      if (!/^\d{4}-\d{2}-\d{2}$/.test(input.expenseDate)) {
        throw new ValidationError("Fecha inválida");
      }
      patch.expenseDate = input.expenseDate;
    }
    if (input.status !== undefined) {
      if (!STATUSES.includes(input.status)) {
        throw new ValidationError("Estado inválido");
      }
      patch.status = input.status;
    }

    const updated = await this.legalExpenses.update(input.id, patch);
    if (!updated) {
      throw new NotFoundError("Gasto legal no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "legal_expense",
      entityId: updated.id,
      summary: `Actualizó gasto legal «${updated.detail}» · RD$ ${updated.amount} · ${updated.status}`,
      metadata: {
        before: {
          amount: existing.amount,
          status: existing.status,
          kind: existing.kind,
          detail: existing.detail,
        },
        after: {
          amount: updated.amount,
          status: updated.status,
          kind: updated.kind,
          detail: updated.detail,
        },
      },
    });

    const after = periodFromIsoDate(updated.expenseDate);
    if (after) {
      await notifyMoneyMove(this.afterMoneyMove, after.year, after.month);
    }
    const before = periodFromIsoDate(existing.expenseDate);
    if (
      before &&
      after &&
      (before.year !== after.year || before.month !== after.month)
    ) {
      await notifyMoneyMove(this.afterMoneyMove, before.year, before.month);
    }

    return updated;
  }
}
