import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type {
  CreateTenantInput,
  Tenant,
  TenantRepository,
} from "../../domain/tenant.js";

const PAYMENT_DAY_MIN = 1;
const PAYMENT_DAY_MAX = 30;

export type UpdateTenantInput = Partial<CreateTenantInput> & { id: string };

export class UpdateTenant {
  constructor(private readonly tenants: TenantRepository) {}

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
    if (input.rentAmount !== undefined && input.rentAmount < 0) {
      throw new ValidationError("Alquiler no puede ser negativo");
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
      ...(input.rentAmount !== undefined ? { rentAmount: input.rentAmount } : {}),
      ...(input.paymentDay !== undefined
        ? { paymentDay: input.paymentDay }
        : {}),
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
