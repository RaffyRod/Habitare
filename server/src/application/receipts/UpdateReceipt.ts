import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import {
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type UpdateReceiptCommand = {
  receiptId: string;
  type: Receipt["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number;
  amount: number;
  status: Receipt["status"];
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

function isHistoricPeriod(
  periodYear: number,
  periodMonth: number,
  now = new Date(),
): boolean {
  const current = now.getFullYear() * 12 + now.getMonth();
  const target = periodYear * 12 + (periodMonth - 1);
  return target < current;
}

/**
 * Admin-only receipt edit with password confirmation.
 */
export class UpdateReceipt {
  constructor(
    private readonly receipts: ReceiptRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: UpdateReceiptCommand): Promise<Receipt> {
    if (input.actorRole !== "admin") {
      throw new ForbiddenError("Solo el administrador puede editar recibos");
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(input.issueDate)) {
      throw new ValidationError("Fecha de emisión inválida");
    }
    if (
      !Number.isFinite(input.amount) ||
      input.amount < 0 ||
      input.amount > 99_999_999
    ) {
      throw new ValidationError("Monto inválido");
    }
    if (
      !Number.isInteger(input.periodYear) ||
      input.periodYear < 2000 ||
      input.periodYear > 2100
    ) {
      throw new ValidationError("Año de período inválido");
    }
    if (
      !Number.isInteger(input.periodMonth) ||
      input.periodMonth < 1 ||
      input.periodMonth > 12
    ) {
      throw new ValidationError("Mes de período inválido");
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

    const existing = await this.receipts.findById(input.receiptId);
    if (!existing) {
      throw new NotFoundError("Recibo no encontrado");
    }
    if (existing.status === "anulado") {
      throw new ConflictError("No se puede editar un recibo anulado");
    }
    if (input.status === "anulado") {
      throw new ValidationError(
        "Use la acción Anular para invalidar un recibo",
      );
    }

    const now = new Date();
    const earliest = new Date(now.getFullYear() - 5, now.getMonth(), 1);
    const latest = new Date(now.getFullYear(), now.getMonth(), 1);
    const target = new Date(input.periodYear, input.periodMonth - 1, 1);
    if (target < earliest || target > latest) {
      throw new DomainError(
        "PERIOD_OUT_OF_RANGE",
        "El período está fuera del rango permitido",
        400,
      );
    }

    const clash = await this.receipts.findByTenantPeriod(
      existing.tenantId,
      input.periodYear,
      input.periodMonth,
      input.type,
    );
    if (clash && clash.id !== existing.id) {
      throw new ConflictError(
        `Ya existe el recibo ${clash.number} de ${input.type} para ${input.periodMonth}/${input.periodYear} de este inquilino`,
        {
          existingReceiptId: clash.id,
          existingNumber: clash.number,
        },
      );
    }

    const updated = await this.receipts.update(input.receiptId, {
      type: input.type,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      amount: input.amount,
      status: input.status,
      isHistoric: isHistoricPeriod(input.periodYear, input.periodMonth),
    });
    if (!updated) {
      throw new NotFoundError("Recibo no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "receipt",
      entityId: updated.id,
      summary: `Editó recibo ${updated.number} (${updated.amount})`,
      metadata: {
        before: {
          type: existing.type,
          amount: existing.amount,
          status: existing.status,
          periodYear: existing.periodYear,
          periodMonth: existing.periodMonth,
        },
        after: {
          type: updated.type,
          amount: updated.amount,
          status: updated.status,
          periodYear: updated.periodYear,
          periodMonth: updated.periodMonth,
        },
      },
    });

    if (updated.type !== "deposito") {
      await notifyMoneyMove(
        this.afterMoneyMove,
        updated.periodYear,
        updated.periodMonth,
      );
    }
    if (
      existing.type !== "deposito" &&
      (existing.periodYear !== updated.periodYear ||
        existing.periodMonth !== updated.periodMonth)
    ) {
      await notifyMoneyMove(
        this.afterMoneyMove,
        existing.periodYear,
        existing.periodMonth,
      );
    }

    return updated;
  }
}
