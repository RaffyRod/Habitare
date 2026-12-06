import {
  ConflictError,
  NotFoundError,
  ValidationError,
} from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { Unit, UnitRepository, UpdateUnitInput } from "../../domain/unit.js";
import type { UserRole } from "../../domain/user.js";

export type UpdateUnitCommand = UpdateUnitInput & {
  id: string;
  actorRole: UserRole;
  actorUserId: string;
  actorUsername: string;
};

export class UpdateUnit {
  constructor(
    private readonly units: UnitRepository,
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(input: UpdateUnitCommand): Promise<Unit> {
    const current = await this.units.findById(input.id);
    if (!current) {
      throw new NotFoundError("Unidad no encontrada");
    }

    const section =
      input.section !== undefined
        ? input.section.trim().toUpperCase()
        : current.section;
    const apartment =
      input.apartment !== undefined
        ? input.apartment.trim().toUpperCase()
        : current.apartment;

    if (!section || !apartment) {
      throw new ValidationError("Sección y apartamento son obligatorios");
    }

    if (section !== current.section || apartment !== current.apartment) {
      const clash = await this.units.findBySectionApartment(section, apartment);
      if (clash && clash.id !== current.id) {
        throw new ConflictError(`Ya existe la unidad ${apartment}`);
      }
    }

    const updated = await this.units.update(input.id, {
      section,
      apartment,
      notes: input.notes,
      isActive: input.isActive,
    });
    if (!updated) {
      throw new NotFoundError("Unidad no encontrada");
    }

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "unit",
      entityId: updated.id,
      summary: `Editó unidad ${updated.apartment} (sección ${updated.section})`,
    });

    return updated;
  }
}
