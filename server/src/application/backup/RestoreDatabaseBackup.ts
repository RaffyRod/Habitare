import { sql } from "drizzle-orm";
import type { AuditLogRepository } from "../../domain/audit.js";
import { ValidationError } from "../../domain/errors.js";
import {
  isSuperAdmin,
  isUserRole,
  maxUserRole,
  type UserRole,
} from "../../domain/user.js";
import type { Db } from "../../infrastructure/db/client.js";
import {
  appSettings,
  auditLogs,
  emailDispatches,
  employees,
  employeeVacations,
  gananciasPeriodApts,
  gananciasPeriods,
  legalExpenses,
  maintenanceIssueEvents,
  maintenanceReports,
  notifications,
  receipts,
  tenantDocuments,
  tenantRentRates,
  tenants,
  units,
  userPermissions,
  users,
  userWorkGroups,
  workGroups,
} from "../../infrastructure/db/schema.js";
import type {
  DatabaseBackupPayload,
  ExpedienteFileBackup,
} from "./ExportDatabaseBackup.js";
import { sanitizeBackupRows } from "./sanitizeBackupRows.js";

export type RestoreDatabaseBackupInput = {
  filename: string;
  contentBase64: string;
  actorUserId: string;
  actorUsername: string;
  actorRole: UserRole;
  /** Wipe then restore expediente disk files from the backup payload. */
  restoreExpedienteFiles?: (files: ExpedienteFileBackup[]) => void;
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

/**
 * Non-super_admin restorers cannot import or become super_admin from JSON.
 */
function sanitizeUserRolesForActor(
  userRows: Record<string, unknown>[],
  actorRole: UserRole,
): Record<string, unknown>[] {
  if (isSuperAdmin(actorRole)) return userRows;
  return userRows.map((row) =>
    row.role === "super_admin" ? { ...row, role: "admin" } : row,
  );
}

/**
 * Session after restore must match the actor username (no identity swap)
 * and must not demote the actor below their pre-restore role.
 */
export function pickSessionUser(
  userRows: Record<string, unknown>[],
  actorUsername: string,
  actorRole: UserRole,
): { id: string; username: string; role: UserRole; isActive: true } {
  const chosen = userRows.find(
    (row) =>
      typeof row.username === "string" &&
      row.username.toLowerCase() === actorUsername.toLowerCase(),
  );
  if (
    !chosen ||
    typeof chosen.id !== "string" ||
    typeof chosen.username !== "string"
  ) {
    throw new ValidationError(
      `Backup sin el usuario «${actorUsername}»: no se puede restaurar sin conservar tu sesión`,
    );
  }
  let role: UserRole = isUserRole(chosen.role) ? chosen.role : "admin";
  // Never invent super_admin for a non-super restorer.
  if (role === "super_admin" && !isSuperAdmin(actorRole)) {
    role = "admin";
  }
  // Never demote the restoring actor (admin→operator self-lockout).
  role = maxUserRole(role, actorRole);
  return {
    id: chosen.id,
    username: chosen.username,
    role,
    isActive: true,
  };
}

function asExpedienteFiles(value: unknown): ExpedienteFileBackup[] {
  if (!Array.isArray(value)) return [];
  const out: ExpedienteFileBackup[] = [];
  for (const row of value) {
    if (!row || typeof row !== "object" || Array.isArray(row)) continue;
    const relativePath = (row as { relativePath?: unknown }).relativePath;
    const contentBase64 = (row as { contentBase64?: unknown }).contentBase64;
    if (typeof relativePath !== "string" || !relativePath.trim()) continue;
    if (typeof contentBase64 !== "string" || !contentBase64) continue;
    out.push({ relativePath, contentBase64 });
  }
  return out;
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
      users: sanitizeUserRolesForActor(userRows, input.actorRole),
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
      employeeVacations: asNormalizedRows(
        (tables as { employeeVacations?: unknown }).employeeVacations,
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
      tenantRentRates: asNormalizedRows(
        (tables as { tenantRentRates?: unknown }).tenantRentRates,
      ),
      emailDispatches: asNormalizedRows(
        (tables as { emailDispatches?: unknown }).emailDispatches,
      ),
      tenantDocuments: asNormalizedRows(
        (tables as { tenantDocuments?: unknown }).tenantDocuments,
      ),
    });

    const sessionUser = pickSessionUser(
      sanitized.users,
      input.actorUsername,
      input.actorRole,
    );
    // Persist preserved role + force active so JWT remint cannot lock out the actor.
    sanitized.users = sanitized.users.map((row) =>
      row.id === sessionUser.id
        ? { ...row, role: sessionUser.role, isActive: true }
        : row,
    );

    const allowedPaths = new Set(
      sanitized.tenantDocuments
        .map((row) =>
          typeof row.relativePath === "string" ? row.relativePath : null,
        )
        .filter((p): p is string => Boolean(p)),
    );
    const expedienteFiles = asExpedienteFiles(
      (payload as { expedienteFiles?: unknown }).expedienteFiles,
    ).filter((file) => allowedPaths.has(file.relativePath));

    // Fail before truncating DB when decoded payloads are oversize.
    for (const file of expedienteFiles) {
      const decoded = Buffer.from(file.contentBase64, "base64");
      if (decoded.length > 15 * 1024 * 1024) {
        throw new ValidationError(
          `Archivo del expediente «${file.relativePath}» supera 15 MB`,
        );
      }
    }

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
          tenant_documents,
          tenant_rent_rates,
          email_dispatches,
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
      await insertRows(tx, employeeVacations, sanitized.employeeVacations);
      await insertRows(tx, maintenanceReports, sanitized.maintenanceReports);
      await insertRows(
        tx,
        maintenanceIssueEvents,
        sanitized.maintenanceIssueEvents,
      );
      await insertRows(tx, auditLogs, sanitized.auditLogs);
      await insertRows(tx, gananciasPeriods, sanitized.gananciasPeriods);
      await insertRows(tx, gananciasPeriodApts, sanitized.gananciasPeriodApts);
      await insertRows(tx, tenantRentRates, sanitized.tenantRentRates);
      await insertRows(tx, emailDispatches, sanitized.emailDispatches);
      await insertRows(tx, tenantDocuments, sanitized.tenantDocuments);
    });

    input.restoreExpedienteFiles?.(expedienteFiles);

    const counts = {
      tenants: sanitized.tenants.length,
      units: sanitized.units.length,
      receipts: sanitized.receipts.length,
      notifications: sanitized.notifications.length,
      legalExpenses: sanitized.legalExpenses.length,
      employees: sanitized.employees.length,
      employeeVacations: sanitized.employeeVacations.length,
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
      tenantRentRates: sanitized.tenantRentRates.length,
      emailDispatches: sanitized.emailDispatches.length,
      tenantDocuments: sanitized.tenantDocuments.length,
      expedienteFiles: expedienteFiles.length,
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
