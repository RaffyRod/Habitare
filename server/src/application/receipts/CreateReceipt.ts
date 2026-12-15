import {
  ConflictError,
  DomainError,
  NotFoundError,
} from "../../domain/errors.js";
import type { Receipt, ReceiptRepository } from "../../domain/receipt.js";
import type { Tenant, TenantRepository } from "../../domain/tenant.js";
import {
  notifyMoneyMove,
  type AfterMoneyMove,
} from "../ganancias/afterMoneyMove.js";
import { GetNextReceiptNumber } from "./GetNextReceiptNumber.js";

export type CreateReceiptInput = {
  tenantId: string;
  type: Receipt["type"];
  issueDate: string;
  periodYear: number;
  periodMonth: number; // 1–12
  amount: number;
  status: Receipt["status"];
  createdByUserId?: string | null;
  siteLabel?: string;
  details?: Record<string, unknown> | null;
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

const HISTORIC_LOOKBACK_YEARS = 5;

function parseStartYearMonth(
  rentStartsOn: string | null | undefined,
  createdAt: Date,
): { year: number; month: number } {
  if (rentStartsOn) {
    const m = /^(\d{4})-(\d{2})/.exec(rentStartsOn);
    if (m) {
      const year = Number(m[1]);
      const month = Number(m[2]);
      if (
        Number.isInteger(year) &&
        Number.isInteger(month) &&
        month >= 1 &&
        month <= 12
      ) {
        return { year, month };
      }
    }
  }
  // Local calendar (SSOT with rentRecurrence / landlord timezone), not UTC.
  return {
    year: createdAt.getFullYear(),
    month: createdAt.getMonth() + 1,
  };
}

function assertPeriodAllowed(
  tenant: Pick<
    Tenant,
    "rentStartsOn" | "createdAt" | "rentRecurrence" | "billingMonth"
  >,
  periodYear: number,
  periodMonth: number,
  options: { skipOccupancyStart?: boolean; type?: Receipt["type"] } = {},
  now = new Date(),
): void {
  const earliest = new Date(
    now.getFullYear() - HISTORIC_LOOKBACK_YEARS,
    now.getMonth(),
    1,
  );
  const end = new Date(now.getFullYear(), now.getMonth(), 1);
  const target = new Date(periodYear, periodMonth - 1, 1);
  if (target < earliest) {
    throw new DomainError(
      "PERIOD_TOO_OLD",
      `Solo se permiten recibos de los últimos ${HISTORIC_LOOKBACK_YEARS} años`,
      400,
    );
  }
  if (target > end) {
    throw new DomainError(
      "PERIOD_IN_FUTURE",
      "No se puede generar recibo de un mes futuro",
      400,
    );
  }
  // Deposits may be collected before occupancy starts.
  if (!options.skipOccupancyStart) {
    const start = parseStartYearMonth(tenant.rentStartsOn, tenant.createdAt);
    if (
      periodYear < start.year ||
      (periodYear === start.year && periodMonth < start.month)
    ) {
      throw new DomainError(
        "PERIOD_BEFORE_TENANT_START",
        `No se puede generar recibo antes del inicio de alquiler (${String(start.month).padStart(2, "0")}/${start.year})`,
        400,
      );
    }
  }
  if (
    options.type === "alquiler" &&
    tenant.rentRecurrence === "annual" &&
    tenant.billingMonth != null &&
    periodMonth !== tenant.billingMonth
  ) {
    throw new DomainError(
      "ANNUAL_OFF_BILLING_MONTH",
      `Inquilino anual: el alquiler solo se cobra en el mes ${String(tenant.billingMonth).padStart(2, "0")}`,
      400,
    );
  }
}

/**
 * Create receipt for current or past month/year (from rentStartsOn/alta through today).
 */
export class CreateReceipt {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly receipts: ReceiptRepository,
    private readonly afterMoneyMove?: AfterMoneyMove | null,
  ) {}

  async execute(input: CreateReceiptInput): Promise<Receipt> {
    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundError("Inquilino no existe");
    }

    if (input.periodMonth < 1 || input.periodMonth > 12) {
      throw new DomainError("INVALID_MONTH", "Mes inválido", 400);
    }
    if (input.amount < 0) {
      throw new DomainError("INVALID_AMOUNT", "Monto inválido", 400);
    }

    if (input.status === "parcial") {
      const details = input.details ?? null;
      const cobro =
        details && typeof details.cobro === "object" && details.cobro
          ? (details.cobro as Record<string, unknown>)
          : null;
      const partial =
        typeof cobro?.partialAmount === "number"
          ? cobro.partialAmount
          : typeof details?.partialAmount === "number"
            ? details.partialAmount
            : null;
      if (partial == null || !(partial > 0)) {
        throw new DomainError(
          "PARTIAL_AMOUNT_REQUIRED",
          "Para estatus parcial debe indicar el monto parcial cobrado",
          400,
        );
      }
    }

    assertPeriodAllowed(tenant, input.periodYear, input.periodMonth, {
      skipOccupancyStart: input.type === "deposito",
      type: input.type,
    });

    if (tenant.inactiveFrom) {
      const stop = new Date(`${tenant.inactiveFrom}T00:00:00`);
      const periodStart = new Date(input.periodYear, input.periodMonth - 1, 1);
      if (periodStart >= stop) {
        throw new DomainError(
          "TENANT_INACTIVE_FROM",
          `Inquilino dado de baja desde ${tenant.inactiveFrom}: no se generan recibos a partir de esa fecha`,
          400,
        );
      }
    } else if (!tenant.isActive) {
      throw new DomainError(
        "TENANT_INACTIVE",
        "Inquilino inactivo: no se pueden generar recibos",
        400,
      );
    }

    if (input.type !== "deposito") {
      const existingPeriod = await this.receipts.findByTenantPeriod(
        input.tenantId,
        input.periodYear,
        input.periodMonth,
        input.type,
      );
      if (existingPeriod) {
        throw new ConflictError(
          `Ya existe el recibo ${existingPeriod.number} de ${input.type} para ${input.periodMonth}/${input.periodYear} de este inquilino`,
          {
            existingReceiptId: existingPeriod.id,
            existingNumber: existingPeriod.number,
            periodYear: existingPeriod.periodYear,
            periodMonth: existingPeriod.periodMonth,
            type: existingPeriod.type,
          },
        );
      }
    }

    const next = await new GetNextReceiptNumber(
      this.tenants,
      this.receipts,
      input.siteLabel ?? "Moreta Reyes",
    ).execute({
      tenantId: input.tenantId,
      year: Number(input.issueDate.slice(0, 4)) || input.periodYear,
    });

    const created = await this.receipts.create({
      number: next.number,
      tenantId: input.tenantId,
      type: input.type,
      issueDate: input.issueDate,
      periodYear: input.periodYear,
      periodMonth: input.periodMonth,
      amount: input.amount,
      status: input.status,
      isHistoric: isHistoricPeriod(input.periodYear, input.periodMonth),
      details: input.details ?? null,
      createdByUserId: input.createdByUserId ?? null,
    });

    if (created.type !== "deposito") {
      await notifyMoneyMove(
        this.afterMoneyMove,
        created.periodYear,
        created.periodMonth,
      );
    }

    return created;
  }
}
