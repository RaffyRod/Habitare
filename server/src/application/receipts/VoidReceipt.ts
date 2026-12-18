import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { DocumentVerificationRepository } from "../../domain/documentVerification.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { PasswordHasher } from "../../domain/security.js";
import type { UserRepository, UserRole } from "../../domain/user.js";
import {
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";

export type VoidReceiptCommand = {
  receiptId: string;
  reason: string;
  adminPassword: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Admin-only receipt void with password confirmation.
 * Voided receipts stay in history but do not count toward collected / profit / expense.
 */
export class VoidReceipt {
  constructor(
    private readonly receipts: ReceiptRepository,
    private readonly users: UserRepository,
    private readonly passwords: PasswordHasher,
    private readonly audit: AuditLogRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
    private readonly verifications?: DocumentVerificationRepository | null,
  ) {}

  async execute(input: VoidReceiptCommand): Promise<Receipt> {
    if (input.actorRole !== "admin" && input.actorRole !== "super_admin") {
      throw new ForbiddenError("Solo el administrador puede anular recibos");
    }
    if (!input.adminPassword) {
      throw new ValidationError("Debe confirmar con su contraseña");
    }
    const reason = input.reason.trim();
    if (reason.length < 3) {
      throw new ValidationError("Indique el motivo de anulación");
    }
    if (reason.length > 500) {
      throw new ValidationError("El motivo es demasiado largo");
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
      throw new ConflictError("Este recibo ya está anulado");
    }

    const voidedAt = new Date().toISOString();
    const details: Record<string, unknown> = {
      ...(existing.details ?? {}),
      void: {
        reason,
        previousStatus: existing.status,
        voidedAt,
        voidedByUserId: input.actorUserId,
        voidedByUsername: input.actorUsername,
      },
    };

    const updated = await this.receipts.update(input.receiptId, {
      type: existing.type,
      issueDate: existing.issueDate,
      periodYear: existing.periodYear,
      periodMonth: existing.periodMonth,
      amount: existing.amount,
      status: "anulado",
      isHistoric: existing.isHistoric,
      details,
    });
    if (!updated) {
      throw new NotFoundError("Recibo no encontrado");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "void",
      entityType: "receipt",
      entityId: updated.id,
      summary: `Anuló recibo ${updated.number} · RD$ ${updated.amount} · Motivo: ${reason}`,
      metadata: {
        number: updated.number,
        amount: updated.amount,
        previousStatus: existing.status,
        reason,
        periodYear: updated.periodYear,
        periodMonth: updated.periodMonth,
        tenantId: updated.tenantId,
      },
    });

    if (this.verifications) {
      const kind = updated.type === "deposito" ? "deposit" : "receipt";
      await this.verifications.markVoidedByEntity(kind, updated.id);
    }

    if (updated.type !== "deposito") {
      await notifyMoneyMove(
        this.afterMoneyMove,
        updated.periodYear,
        updated.periodMonth,
      );
    }

    return updated;
  }
}
