import { sql } from "drizzle-orm";
import type { AuditLogRepository } from "../../domain/audit.js";
import { ValidationError } from "../../domain/errors.js";
import type { Db } from "../../infrastructure/db/client.js";
import {
  appSettings,
  auditLogs,
  gananciasPeriodApts,
  gananciasPeriods,
  legalExpenses,
  maintenanceIssueEvents,
  maintenanceReports,
  notifications,
  receipts,
  tenants,
  units,
  userPermissions,
  users,
  userWorkGroups,
  workGroups,
} from "../../infrastructure/db/schema.js";
import type { DatabaseBackupPayload } from "./ExportDatabaseBackup.js";

export type RestoreDatabaseBackupInput = {
  filename: string;
  contentBase64: string;
  actorUserId: string;
  actorUsername: string;
};

export type RestoreDatabaseBackupResult = {
  ok: true;
  format: "habitare-backup-v1";
  exportedAt: string | null;
  counts: Record<string, number>;
};

type Tx = Parameters<Parameters<Db["db"]["transaction"]>[0]>[0];

function decodeBase64(contentBase64: string): Buffer {
  const cleaned = contentBase64.replace(/^data:[^;]+;base64,/, "");
  return Buffer.from(cleaned, "base64");
}

function asRows(value: unknown): Record<string, unknown>[] {
  if (!Array.isArray(value)) return [];
  return value.filter(
    (row): row is Record<string, unknown> =>
      Boolean(row) && typeof row === "object" && !Array.isArray(row),
  );
}

const ISO_TS =
  /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;

/**
 * JSON round-trip turns Date into strings; drizzle timestamps need Date.
 */
function normalizeRow(row: Record<string, unknown>): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  for (const [key, value] of Object.entries(row)) {
    if (typeof value === "string" && ISO_TS.test(value)) {
      out[key] = new Date(value);
      continue;
    }
    out[key] = value;
  }
  return out;
}

function asNormalizedRows(value: unknown): Record<string, unknown>[] {
  return asRows(value).map(normalizeRow);
}

/**
 * Detect and parse Habitare full backup JSON (habitare-backup-v1).
 */
export function parseHabitareBackupPayload(
  raw: unknown,
): DatabaseBackupPayload {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    throw new ValidationError(
      "Backup inválido: se espera un JSON habitare-backup-v1",
    );
  }
  const data = raw as Partial<DatabaseBackupPayload>;
  if (data.format !== "habitare-backup-v1") {
    throw new ValidationError(
      "Backup inválido: formato distinto de habitare-backup-v1. Si es solo inquilinos, usa «Importar inquilinos».",
    );
  }
  if (!data.tables || typeof data.tables !== "object") {
    throw new ValidationError("Backup inválido: falta tables");
  }
  return data as DatabaseBackupPayload;
}

async function insertRows(
  tx: Tx,
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  table: any,
  rows: Record<string, unknown>[],
): Promise<void> {
  if (rows.length === 0) return;
  const size = 200;
  for (let i = 0; i < rows.length; i += size) {
    await tx.insert(table).values(rows.slice(i, i + size) as never);
  }
}

/**
 * Replace local DB contents with a Habitare full backup dump.
 */
export class RestoreDatabaseBackup {
  constructor(
    private readonly db: Db["db"],
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(
    input: RestoreDatabaseBackupInput,
  ): Promise<RestoreDatabaseBackupResult> {
    let parsed: unknown;
    try {
      const text = decodeBase64(input.contentBase64)
        .toString("utf8")
        .replace(/^\uFEFF/, "");
      parsed = JSON.parse(text) as unknown;
    } catch {
      throw new ValidationError("No se pudo leer el JSON del backup");
    }

    const payload = parseHabitareBackupPayload(parsed);
    const tables = payload.tables;

    const userRows = asNormalizedRows(tables.users);
    if (userRows.length === 0) {
      throw new ValidationError(
        "Backup sin usuarios: no se puede restaurar (quedarías sin acceso)",
      );
    }

    const unitRows = asNormalizedRows(tables.units);
    const tenantRows = asNormalizedRows(tables.tenants);
    const receiptRows = asNormalizedRows(tables.receipts);
    const notificationRows = asNormalizedRows(
      (tables as { notifications?: unknown }).notifications,
    );
    const legalExpenseRows = asNormalizedRows(
      (tables as { legalExpenses?: unknown }).legalExpenses,
    );
    const maintenanceRows = asNormalizedRows(tables.maintenanceReports);
    const maintenanceEventRows = asNormalizedRows(
      (tables as { maintenanceIssueEvents?: unknown }).maintenanceIssueEvents,
    );
    const permissionRows = asNormalizedRows(tables.userPermissions);
    const groupRows = asNormalizedRows(tables.workGroups);
    const membershipRows = asNormalizedRows(tables.userWorkGroups);
    const settingsRows = asNormalizedRows(tables.appSettings);
    const auditRows = asNormalizedRows(tables.auditLogs);
    const gananciasPeriodRows = asNormalizedRows(
      (tables as { gananciasPeriods?: unknown }).gananciasPeriods,
    );
    const gananciasAptRows = asNormalizedRows(
      (tables as { gananciasPeriodApts?: unknown }).gananciasPeriodApts,
    );

    await this.db.transaction(async (tx) => {
      await tx.execute(sql`
        TRUNCATE TABLE
          ganancias_period_apts,
          ganancias_periods,
          maintenance_issue_events,
          audit_logs,
          legal_expenses,
          notifications,
          receipts,
          maintenance_reports,
          user_permissions,
          user_work_groups,
          tenants,
          units,
          users,
          work_groups,
          app_settings
        RESTART IDENTITY CASCADE
      `);

      await insertRows(tx, workGroups, groupRows);
      await insertRows(tx, users, userRows);
      await insertRows(tx, units, unitRows);
      await insertRows(tx, tenants, tenantRows);
      await insertRows(tx, appSettings, settingsRows);
      await insertRows(tx, userPermissions, permissionRows);
      await insertRows(tx, userWorkGroups, membershipRows);
      await insertRows(tx, receipts, receiptRows);
      await insertRows(tx, notifications, notificationRows);
      await insertRows(tx, legalExpenses, legalExpenseRows);
      await insertRows(tx, maintenanceReports, maintenanceRows);
      await insertRows(tx, maintenanceIssueEvents, maintenanceEventRows);
      await insertRows(tx, auditLogs, auditRows);
      await insertRows(tx, gananciasPeriods, gananciasPeriodRows);
      await insertRows(tx, gananciasPeriodApts, gananciasAptRows);
    });

    const counts = {
      tenants: tenantRows.length,
      units: unitRows.length,
      receipts: receiptRows.length,
      notifications: notificationRows.length,
      legalExpenses: legalExpenseRows.length,
      maintenanceReports: maintenanceRows.length,
      maintenanceIssueEvents: maintenanceEventRows.length,
      users: userRows.length,
      userPermissions: permissionRows.length,
      workGroups: groupRows.length,
      userWorkGroups: membershipRows.length,
      appSettings: settingsRows.length,
      auditLogs: auditRows.length,
      gananciasPeriods: gananciasPeriodRows.length,
      gananciasPeriodApts: gananciasAptRows.length,
    };

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "update",
      entityType: "settings",
      entityId: input.actorUserId,
      summary: `Restauró backup ${input.filename} (${tenantRows.length} inquilinos, ${receiptRows.length} recibos)`,
      metadata: {
        filename: input.filename,
        exportedAt: payload.exportedAt ?? null,
        counts,
      },
    });

    return {
      ok: true,
      format: "habitare-backup-v1",
      exportedAt: payload.exportedAt ?? null,
      counts,
    };
  }
}
