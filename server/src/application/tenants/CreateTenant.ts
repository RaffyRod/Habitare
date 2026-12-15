import { ConflictError, ValidationError } from "../../domain/errors.js";
import type {
  CreateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type { TenantRentRateRepository } from "../../domain/tenantRentRate.js";
import type { UnitRepository } from "../../domain/unit.js";
import { syncUnitOccupancyNotes } from "../units/syncUnitOccupancyNotes.js";

const PAYMENT_DAY_MIN = 1;
const PAYMENT_DAY_MAX = 30;

/** Local calendar date (avoid UTC day shift from toISOString). */
function todayLocalIsoDate(): string {
  const d = new Date();
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export class CreateTenant {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly units?: UnitRepository,
    private readonly rentRates?: TenantRentRateRepository,
  ) {}

  async execute(input: CreateTenantInput): Promise<Tenant> {
    if (!input.fullName.trim()) {
      throw new ValidationError("Nombre del inquilino es obligatorio");
    }
    if (!input.apartment.trim()) {
      throw new ValidationError("Apartamento es obligatorio");
    }
    if (
      !Number.isInteger(input.paymentDay) ||
      input.paymentDay < PAYMENT_DAY_MIN ||
      input.paymentDay > PAYMENT_DAY_MAX
    ) {
      throw new ValidationError("Día de pago debe estar entre 1 y 30");
    }
    if (input.rentAmount < 0) {
      throw new ValidationError("Alquiler no puede ser negativo");
    }
    const rentRecurrence =
      input.rentRecurrence === "annual" ? "annual" : "monthly";
    if (rentRecurrence === "annual") {
      const month = input.billingMonth;
      if (
        month == null ||
        !Number.isInteger(month) ||
        month < 1 ||
        month > 12
      ) {
        throw new ValidationError(
          "Mes de cobro requerido para recurrencia anual (1–12)",
        );
      }
    }

    const section = input.section.trim().toUpperCase();
    const apartment = input.apartment.trim().toUpperCase();
    // list() — findBySectionApartment is ambiguous when legacy dups exist.
    const occupant = (await this.tenants.list()).find(
      (t) => t.isActive && t.section === section && t.apartment === apartment,
    );
    if (occupant) {
      throw new ConflictError(
        `Ya hay un inquilino activo en ${section}-${apartment} (${occupant.fullName})`,
        {
          existingTenantId: occupant.id,
          section,
          apartment,
        },
      );
    }

    const rentStartsOn = input.rentStartsOn?.trim() || todayLocalIsoDate();
    const contractExpiresOn = input.contractExpiresOn?.trim() || null;
    if (contractExpiresOn && rentStartsOn > contractExpiresOn) {
      throw new ValidationError(
        "La fecha de efectividad no puede ser posterior al vencimiento del contrato",
      );
    }

    const created = await this.tenants.create({
      ...input,
      rentRecurrence,
      billingMonth: rentRecurrence === "annual" ? input.billingMonth : null,
      rentStartsOn,
      contractExpiresOn,
      fullName: input.fullName.trim(),
      apartment,
      section,
      phone: input.phone?.trim() || null,
      email: input.email?.trim().toLowerCase() || null,
    });
    if (this.rentRates) {
      await this.rentRates.create({
        tenantId: created.id,
        amount: created.rentAmount,
        effectiveFrom: created.rentStartsOn ?? rentStartsOn,
        createdByUserId: null,
      });
    }
    if (this.units) {
      await syncUnitOccupancyNotes(
        this.units,
        created.section,
        created.apartment,
        created.fullName,
      );
    }
    return created;
  }
}
