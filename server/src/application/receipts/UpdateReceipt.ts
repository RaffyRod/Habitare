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
  /** Required when switching into parcial (or keeping parcial without prior cobro). */
  details?: Record<string, unknown> | null;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

function partialAmountFromDetails(
  details: Record<string, unknown> | null | undefined,
): number | null {
  if (!details) return null;
  const cobro = details.cobro;
  if (cobro && typeof cobro === "object") {
    const n = (cobro as { partialAmount?: unknown }).partialAmount;
    if (typeof n === "number" && Number.isFinite(n) && n > 0) return n;
  }
  const direct = details.partialAmount;
  if (typeof direct === "number" && Number.isFinite(direct) && direct > 0) {
    return direct;
  }
  return null;
}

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
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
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

    let nextDetails = input.details !== undefined ? input.details : undefined;
    if (input.status === "parcial") {
      const fromInput = partialAmountFromDetails(input.details ?? undefined);
      const fromExisting = partialAmountFromDetails(existing.details);
      if (fromInput == null && fromExisting == null) {
        throw new ValidationError(
          "Para estatus parcial debe indicar el monto parcial cobrado",
        );
      }
      if (fromInput != null && input.details) {
        nextDetails = input.details;
      }
    }

    const updated = await this.receipts.update(input.receiptId, {
      type: input.type,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      amount: input.amount,
      status: input.status,
      ...(nextDetails !== undefined ? { details: nextDetails } : {}),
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

    /** Refresh any period whose rent income may have changed (incl. alquiler↔deposito). */
    const periods = new Set<string>();
    if (updated.type !== "deposito" || existing.type !== "deposito") {
      periods.add(`${updated.periodYear}-${updated.periodMonth}`);
    }
    if (existing.type !== "deposito") {
      periods.add(`${existing.periodYear}-${existing.periodMonth}`);
    }
    for (const key of periods) {
      const [y, m] = key.split("-").map(Number);
      await notifyMoneyMove(this.afterMoneyMove, y!, m!);
    }

    return updated;
  }
}
