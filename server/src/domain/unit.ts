export type Unit = {
  id: string;
  section: string;
  apartment: string;
  notes: string | null;
  isActive: boolean;
  createdAt: Date;
  updatedAt: Date;
};

export type CreateUnitInput = {
  section: string;
  apartment: string;
  notes?: string | null;
};

export type UpdateUnitInput = {
  section?: string;
  apartment?: string;
  notes?: string | null;
  isActive?: boolean;
};

/** Port — residential units / apartments inventory. */
export interface UnitRepository {
  list(): Promise<Unit[]>;
  findById(id: string): Promise<Unit | null>;
  findBySectionApartment(
    section: string,
    apartment: string,
  ): Promise<Unit | null>;
  create(input: CreateUnitInput): Promise<Unit>;
  update(id: string, input: UpdateUnitInput): Promise<Unit | null>;
  delete(id: string): Promise<boolean>;
}
