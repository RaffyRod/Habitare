import { ValidationError } from "../../domain/errors.js";
import type {
  CreateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";
import type { UnitRepository } from "../../domain/unit.js";
import { syncUnitOccupancyNotes } from "../units/syncUnitOccupancyNotes.js";

const PAYMENT_DAY_MIN = 1;
const PAYMENT_DAY_MAX = 30;

export class CreateTenant {
  constructor(
    private readonly tenants: TenantRepository,
    private readonly units?: UnitRepository,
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

    const created = await this.tenants.create({
      ...input,
      fullName: input.fullName.trim(),
      apartment: input.apartment.trim().toUpperCase(),
      section: input.section.trim().toUpperCase(),
      phone: input.phone?.trim() || null,
    });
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
