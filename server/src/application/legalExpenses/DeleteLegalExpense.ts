import {
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { LegalExpenseRepository } from "../../domain/legalExpense.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import {
  notifyMoneyMove,
  periodFromIsoDate,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type DeleteLegalExpenseCommand = {
  id: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Deletes a legal expense after confirming the actor password.
 */
export class DeleteLegalExpense {
  constructor(
    private readonly legalExpenses: LegalExpenseRepository,
    private readonly tenants: TenantRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: DeleteLegalExpenseCommand): Promise<void> {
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

    const existing = await this.legalExpenses.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Gasto legal no encontrado");
    }

    const tenant = await this.tenants.findById(existing.tenantId);
    const where = tenant
      ? `${tenant.fullName} (${tenant.apartment})`
      : existing.tenantId;

    const deleted = await this.legalExpenses.delete(input.id);
    if (!deleted) {
      throw new NotFoundError("Gasto legal no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "delete",
      entityType: "legal_expense",
      entityId: existing.id,
      summary: `Eliminó gasto legal «${existing.detail}» · ${where} · RD$ ${existing.amount}`,
      metadata: {
        tenantId: existing.tenantId,
        kind: existing.kind,
        amount: existing.amount,
        status: existing.status,
      },
    });

    const period = periodFromIsoDate(existing.expenseDate);
    if (period) {
      await notifyMoneyMove(this.afterMoneyMove, period.year, period.month);
    }
  }
}
