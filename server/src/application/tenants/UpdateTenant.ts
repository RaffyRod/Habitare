import {
  DomainError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type { ReceiptRepository } from "../../domain/receipt.js";
import type {
  CreateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";

const PAYMENT_DAY_MIN = 1;
const PAYMENT_DAY_MAX = 30;

export type UpdateTenantInput = Partial<CreateTenantInput> & {
  id: string;
  /** Required when moving rentStartsOn after existing alquiler receipts. */
  confirmRentStartAfterReceipts?: boolean;
};

function parseStartYearMonth(
  iso: string | null | undefined,
): { year: number; month: number } | null {
  if (!iso) return null;
  const m = /^(\d{4})-(\d{2})/.exec(iso.trim());
  if (!m) return null;
  const year = Number(m[1]);
  const month = Number(m[2]);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    month < 1 ||
    month > 12
  ) {
    return null;
  }
  return { year, month };
}

function periodBeforeStart(
  periodYear: number,
  periodMonth: number,
  start: { year: number; month: number },
): boolean {
  return (
    periodYear < start.year ||
    (periodYear === start.year && periodMonth < start.month)
  );
}

export class UpdateTenant {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly receipts?: ReceiptRepository | null,
  ) {}

  async execute(input: UpdateTenantInput): Promise<Tenant> {
    const existing = await this.tenants.findById(input.id);
    if (!existing) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    if (input.fullName !== undefined && !input.fullName.trim()) {
      throw new ValidationError("Nombre del inquilino es obligatorio");
    }
    if (input.apartment !== undefined && !input.apartment.trim()) {
      throw new ValidationError("Apartamento es obligatorio");
    }
    if (input.paymentDay !== undefined) {
      if (
        !Number.isInteger(input.paymentDay) ||
        input.paymentDay < PAYMENT_DAY_MIN ||
        input.paymentDay > PAYMENT_DAY_MAX
      ) {
        throw new ValidationError("Día de pago debe estar entre 1 y 30");
      }
    }
    if (input.rentAmount !== undefined) {
      throw new ValidationError(
        "Para cambiar el monto use el ajuste de alquiler con fecha de efectividad",
      );
    }
    if (
      input.rentRecurrence !== undefined &&
      input.rentRecurrence !== "monthly" &&
      input.rentRecurrence !== "annual"
    ) {
      throw new ValidationError("Recurrencia inválida");
    }
    if (input.billingMonth !== undefined && input.billingMonth !== null) {
      if (
        !Number.isInteger(input.billingMonth) ||
        input.billingMonth < 1 ||
        input.billingMonth > 12
      ) {
        throw new ValidationError("Mes de cobro debe estar entre 1 y 12");
      }
    }
    const nextRecurrence = input.rentRecurrence ?? existing.rentRecurrence;
    if (
      nextRecurrence === "annual" &&
      (input.rentRecurrence !== undefined || input.billingMonth !== undefined)
    ) {
      const month =
        input.billingMonth !== undefined
          ? input.billingMonth
          : existing.billingMonth;
      if (month == null) {
        throw new ValidationError(
          "Mes de cobro requerido para recurrencia anual",
        );
      }
    }

    const nextStart =
      input.rentStartsOn !== undefined
        ? input.rentStartsOn?.trim() || null
        : existing.rentStartsOn;
    const nextEnds =
      input.contractExpiresOn !== undefined
        ? input.contractExpiresOn
        : existing.contractExpiresOn;
    // Only enforce start≤expiry when the caller is changing a date field.
    // Otherwise corrupted legacy rows would block unrelated edits (phone, name).
    const datesTouched =
      input.rentStartsOn !== undefined || input.contractExpiresOn !== undefined;
    if (datesTouched && nextStart && nextEnds && nextStart > nextEnds) {
      throw new ValidationError(
        "La fecha de inicio de alquiler no puede ser posterior al vencimiento del contrato",
      );
    }

    if (
      input.rentStartsOn !== undefined &&
      this.receipts &&
      nextStart !== existing.rentStartsOn
    ) {
      const startYm = parseStartYearMonth(nextStart);
      if (startYm) {
        const all = await this.receipts.list();
        const prior = all.filter(
          (r) =>
            r.tenantId === input.id &&
            r.type === "alquiler" &&
            r.status !== "anulado" &&
            periodBeforeStart(r.periodYear, r.periodMonth, startYm),
        );
        if (prior.length > 0 && !input.confirmRentStartAfterReceipts) {
          const sample = prior
            .slice(0, 3)
            .map(
              (r) =>
                `${String(r.periodMonth).padStart(2, "0")}/${r.periodYear}`,
            )
            .join(", ");
          throw new DomainError(
            "RENT_START_AFTER_RECEIPTS",
            `Hay ${prior.length} recibo(s) de alquiler antes del nuevo inicio (${sample}${prior.length > 3 ? "…" : ""}). Confirme para continuar.`,
            409,
          );
        }
      }
    }

    const updated = await this.tenants.update(input.id, {
      ...(input.section !== undefined
        ? { section: input.section.trim().toUpperCase() }
        : {}),
      ...(input.apartment !== undefined
        ? { apartment: input.apartment.trim().toUpperCase() }
        : {}),
      ...(input.fullName !== undefined
        ? { fullName: input.fullName.trim() }
        : {}),
      ...(input.phone !== undefined
        ? { phone: input.phone?.trim() || null }
        : {}),
      ...(input.email !== undefined
        ? { email: input.email?.trim().toLowerCase() || null }
        : {}),
      ...(input.paymentDay !== undefined
        ? { paymentDay: input.paymentDay }
        : {}),
      ...(input.rentRecurrence !== undefined
        ? { rentRecurrence: input.rentRecurrence }
        : {}),
      ...(input.billingMonth !== undefined
        ? { billingMonth: input.billingMonth }
        : {}),
      ...(input.rentStartsOn !== undefined ? { rentStartsOn: nextStart } : {}),
      ...(input.contractExpiresOn !== undefined
        ? { contractExpiresOn: input.contractExpiresOn }
        : {}),
    });

    if (!updated) {
      throw new NotFoundError("Inquilino no encontrado");
    }
    return updated;
  }
}
