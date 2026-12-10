import { sql } from "drizzle-orm";
import type { AuditLogRepository } from "../../domain/audit.js";
import { ValidationError } from "../../domain/errors.js";
import type { UserRole } from "../../domain/user.js";
import type { Db } from "../../infrastructure/db/client.js";
import {
  appSettings,
  auditLogs,
  employees,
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
import { sanitizeBackupRows } from "./sanitizeBackupRows.js";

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
  /** Restored user matching the actor (for reminting JWT). */
  sessionUserId: string;
  sessionUsername: string;
  sessionRole: UserRole;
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

function pickSessionUser(
  userRows: Record<string, unknown>[],
  actorUsername: string,
): { id: string; username: string; role: UserRole } {
  const byName = userRows.find(
    (row) =>
      typeof row.username === "string" &&
      row.username.toLowerCase() === actorUsername.toLowerCase(),
  );
  const chosen = byName ?? userRows[0];
  if (
    !chosen ||
    typeof chosen.id !== "string" ||
    typeof chosen.username !== "string"
  ) {
    throw new ValidationError(
      "Backup sin usuario usable para continuar la sesión",
    );
  }
  const role = chosen.role;
  if (
    role !== "admin" &&
    role !== "subadmin" &&
    role !== "super_admin" &&
    role !== "operator"
  ) {
    // Fall back — unknown roles still need a JWT role string.
    return {
      id: chosen.id,
      username: chosen.username,
      role: "admin",
    };
  }
  return { id: chosen.id, username: chosen.username, role };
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

    const sanitized = sanitizeBackupRows({
      users: userRows,
      units: asNormalizedRows(tables.units),
      tenants: asNormalizedRows(tables.tenants),
      workGroups: asNormalizedRows(tables.workGroups),
      userPermissions: asNormalizedRows(tables.userPermissions),
      userWorkGroups: asNormalizedRows(tables.userWorkGroups),
      receipts: asNormalizedRows(tables.receipts),
      notifications: asNormalizedRows(
        (tables as { notifications?: unknown }).notifications,
      ),
      legalExpenses: asNormalizedRows(
        (tables as { legalExpenses?: unknown }).legalExpenses,
      ),
      employees: asNormalizedRows(
        (tables as { employees?: unknown }).employees,
      ),
      maintenanceReports: asNormalizedRows(tables.maintenanceReports),
      maintenanceIssueEvents: asNormalizedRows(
        (tables as { maintenanceIssueEvents?: unknown }).maintenanceIssueEvents,
      ),
      auditLogs: asNormalizedRows(tables.auditLogs),
      appSettings: asNormalizedRows(tables.appSettings),
      gananciasPeriods: asNormalizedRows(
        (tables as { gananciasPeriods?: unknown }).gananciasPeriods,
      ),
      gananciasPeriodApts: asNormalizedRows(
        (tables as { gananciasPeriodApts?: unknown }).gananciasPeriodApts,
      ),
    });

    const sessionUser = pickSessionUser(sanitized.users, input.actorUsername);

    await this.db.transaction(async (tx) => {
      await tx.execute(sql`
        TRUNCATE TABLE
          ganancias_period_apts,
          ganancias_periods,
          maintenance_issue_events,
          audit_logs,
          legal_expenses,
          employee_vacations,
          employees,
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

      await insertRows(tx, workGroups, sanitized.workGroups);
      await insertRows(tx, users, sanitized.users);
      await insertRows(tx, units, sanitized.units);
      await insertRows(tx, tenants, sanitized.tenants);
      await insertRows(tx, appSettings, sanitized.appSettings);
      await insertRows(tx, userPermissions, sanitized.userPermissions);
      await insertRows(tx, userWorkGroups, sanitized.userWorkGroups);
      await insertRows(tx, receipts, sanitized.receipts);
      await insertRows(tx, notifications, sanitized.notifications);
      await insertRows(tx, legalExpenses, sanitized.legalExpenses);
      await insertRows(tx, employees, sanitized.employees);
      await insertRows(tx, maintenanceReports, sanitized.maintenanceReports);
      await insertRows(
        tx,
        maintenanceIssueEvents,
        sanitized.maintenanceIssueEvents,
      );
      await insertRows(tx, auditLogs, sanitized.auditLogs);
      await insertRows(tx, gananciasPeriods, sanitized.gananciasPeriods);
      await insertRows(tx, gananciasPeriodApts, sanitized.gananciasPeriodApts);
    });

    const counts = {
      tenants: sanitized.tenants.length,
      units: sanitized.units.length,
      receipts: sanitized.receipts.length,
      notifications: sanitized.notifications.length,
      legalExpenses: sanitized.legalExpenses.length,
      employees: sanitized.employees.length,
      maintenanceReports: sanitized.maintenanceReports.length,
      maintenanceIssueEvents: sanitized.maintenanceIssueEvents.length,
      users: sanitized.users.length,
      userPermissions: sanitized.userPermissions.length,
      workGroups: sanitized.workGroups.length,
      userWorkGroups: sanitized.userWorkGroups.length,
      appSettings: sanitized.appSettings.length,
      auditLogs: sanitized.auditLogs.length,
      gananciasPeriods: sanitized.gananciasPeriods.length,
      gananciasPeriodApts: sanitized.gananciasPeriodApts.length,
    };

    // Best-effort: DB already restored; never fail the HTTP response on audit.
    await this.audit
      .create({
        actorUserId: sessionUser.id,
        actorUsername: sessionUser.username,
        action: "update",
        entityType: "settings",
        entityId: sessionUser.id,
        summary: `Restauró backup ${input.filename} (${sanitized.tenants.length} inquilinos, ${sanitized.receipts.length} recibos)`,
        metadata: {
          filename: input.filename,
          exportedAt: payload.exportedAt ?? null,
          counts,
        },
      })
      .catch(() => undefined);

    return {
      ok: true,
      format: "habitare-backup-v1",
      exportedAt: payload.exportedAt ?? null,
      counts,
      sessionUserId: sessionUser.id,
      sessionUsername: sessionUser.username,
      sessionRole: sessionUser.role,
    };
  }
}
