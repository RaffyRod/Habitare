import { ConflictError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Unit, UnitRepository } from "../../domain/unit.js";
import type { UserRole } from "../../domain/user.js";

export type CreateUnitCommand = {
  section: string;
  apartment: string;
  notes?: string | null;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

export class CreateUnit {
  constructor(
    private readonly units: UnitRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: CreateUnitCommand): Promise<Unit> {
    const section = input.section.trim().toUpperCase();
    const apartment = input.apartment.trim().toUpperCase();
    if (!section || !apartment) {
      throw new ValidationError("Sección y apartamento son obligatorios");
    }

    const existing = await this.units.findBySectionApartment(section, apartment);
    if (existing) {
      throw new ConflictError(`Ya existe la unidad ${apartment}`);
    }

    const unit = await this.units.create({
      section,
      apartment,
      notes: input.notes ?? null,
    });

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "unit",
      entityId: unit.id,
      summary: `Agregó unidad ${unit.apartment} (sección ${unit.section})`,
    });

    return unit;
  }
}
