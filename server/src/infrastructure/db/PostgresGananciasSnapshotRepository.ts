import { and, eq } from "drizzle-orm";
import type {
  GananciasAptSnapshot,
  GananciasPeriodSnapshot,
  GananciasSnapshotRepository,
  UpsertGananciasPeriodInput,
} from "../../domain/gananciasSnapshot.js";
import type { Db } from "./client.js";
import { gananciasPeriodApts, gananciasPeriods } from "./schema.js";

function toPeriod(
  row: typeof gananciasPeriods.$inferSelect,
): GananciasPeriodSnapshot {
  return {
    id: row.id,
    periodYear: row.periodYear,
    periodMonth: row.periodMonth,
    income: Number(row.income),
    maintApts: Number(row.maintApts),
    maintAreas: Number(row.maintAreas),
    legal: Number(row.legal),
    salaries: Number(row.salaries ?? 0),
    egresos: Number(row.egresos),
    gain: Number(row.gain),
    faltante: Number(row.faltante),
    computedAt: row.computedAt,
  };
}

function toApt(
  row: typeof gananciasPeriodApts.$inferSelect,
): GananciasAptSnapshot {
  return {
    id: row.id,
    periodId: row.periodId,
    section: row.section,
    apartment: row.apartment,
    tenantName: row.tenantName,
    income: Number(row.income),
    maint: Number(row.maint),
    legal: Number(row.legal),
    egresos: Number(row.egresos),
    gain: Number(row.gain),
    faltante: Number(row.faltante),
  };
}

export class PostgresGananciasSnapshotRepository implements GananciasSnapshotRepository {
  constructor(private readonly db: Db["db"]) {}

  async findPeriod(
    periodYear: number,
    periodMonth: number,
  ): Promise<GananciasPeriodSnapshot | null> {
    const rows = await this.db
      .select()
      .from(gananciasPeriods)
      .where(
        and(
          eq(gananciasPeriods.periodYear, periodYear),
          eq(gananciasPeriods.periodMonth, periodMonth),
        ),
      )
      .limit(1);
    return rows[0] ? toPeriod(rows[0]) : null;
  }

  async listApts(periodId: string): Promise<GananciasAptSnapshot[]> {
    const rows = await this.db
      .select()
      .from(gananciasPeriodApts)
      .where(eq(gananciasPeriodApts.periodId, periodId));
    return rows.map(toApt);
  }

  async upsertPeriod(
    input: UpsertGananciasPeriodInput,
  ): Promise<GananciasPeriodSnapshot> {
    const now = new Date();
    const existing = await this.findPeriod(input.periodYear, input.periodMonth);

    let periodId: string;
    if (existing) {
      const rows = await this.db
        .update(gananciasPeriods)
        .set({
          income: String(input.income),
          maintApts: String(input.maintApts),
          maintAreas: String(input.maintAreas),
          legal: String(input.legal),
          salaries: String(input.salaries),
          egresos: String(input.egresos),
          gain: String(input.gain),
          faltante: String(input.faltante),
          computedAt: now,
        })
        .where(eq(gananciasPeriods.id, existing.id))
        .returning();
      periodId = rows[0]!.id;
      await this.db
        .delete(gananciasPeriodApts)
        .where(eq(gananciasPeriodApts.periodId, periodId));
    } else {
      const rows = await this.db
        .insert(gananciasPeriods)
        .values({
          periodYear: input.periodYear,
          periodMonth: input.periodMonth,
          income: String(input.income),
          maintApts: String(input.maintApts),
          maintAreas: String(input.maintAreas),
          legal: String(input.legal),
          salaries: String(input.salaries),
          egresos: String(input.egresos),
          gain: String(input.gain),
          faltante: String(input.faltante),
          computedAt: now,
        })
        .returning();
      periodId = rows[0]!.id;
    }

    if (input.apartments.length > 0) {
      await this.db.insert(gananciasPeriodApts).values(
        input.apartments.map((apt) => ({
          periodId,
          section: apt.section,
          apartment: apt.apartment,
          tenantName: apt.tenantName,
          income: String(apt.income),
          maint: String(apt.maint),
          legal: String(apt.legal),
          egresos: String(apt.egresos),
          gain: String(apt.gain),
          faltante: String(apt.faltante),
        })),
      );
    }

    const saved = await this.findPeriod(input.periodYear, input.periodMonth);
    return saved!;
  }
}
