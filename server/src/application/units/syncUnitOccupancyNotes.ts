import type { UnitRepository } from "../../domain/unit.js";

/**
 * Keeps unit notes aligned with live occupancy so "Disponible" is not stale.
 */
export async function syncUnitOccupancyNotes(
  units: UnitRepository,
  section: string,
  apartment: string,
  occupiedBy: string | null,
): Promise<void> {
  const unit = await units.findBySectionApartment(section, apartment);
  if (!unit) return;
  const notes = occupiedBy ? `Unidad de ${occupiedBy}` : "Disponible";
  if ((unit.notes ?? "") === notes) return;
  await units.update(unit.id, { notes });
}
