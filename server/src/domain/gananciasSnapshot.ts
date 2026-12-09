export type GananciasPeriodSnapshot = {
  id: string;
  periodYear: number;
  /** 1–12 for month; 0 = full year aggregate */
  periodMonth: number;
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries: number;
  egresos: number;
  gain: number;
  faltante: number;
  computedAt: Date;
};

export type GananciasAptSnapshot = {
  id: string;
  periodId: string;
  section: string;
  apartment: string;
  tenantName: string;
  income: number;
  maint: number;
  legal: number;
  egresos: number;
  gain: number;
  faltante: number;
};

export type UpsertGananciasPeriodInput = {
  periodYear: number;
  periodMonth: number;
  income: number;
  maintApts: number;
  maintAreas: number;
  legal: number;
  salaries: number;
  egresos: number;
  gain: number;
  faltante: number;
  apartments: Array<{
    section: string;
    apartment: string;
    tenantName: string;
    income: number;
    maint: number;
    legal: number;
    egresos: number;
    gain: number;
    faltante: number;
  }>;
};

export interface GananciasSnapshotRepository {
  upsertPeriod(
    input: UpsertGananciasPeriodInput,
  ): Promise<GananciasPeriodSnapshot>;
  findPeriod(
    periodYear: number,
    periodMonth: number,
  ): Promise<GananciasPeriodSnapshot | null>;
  listApts(periodId: string): Promise<GananciasAptSnapshot[]>;
}
