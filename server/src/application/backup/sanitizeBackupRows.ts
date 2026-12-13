/**
 * Keeps restore inserts FK-safe when backup references missing users/tenants/etc.
 */

import { PERMISSION_KEYS } from "../../domain/permissionCatalog.js";
import { ExpedienteFileStore } from "../../infrastructure/files/ExpedienteFileStore.js";

const ALLOWED_PERMISSIONS = new Set<string>(PERMISSION_KEYS);

function idSet(rows: Record<string, unknown>[]): Set<string> {
  const out = new Set<string>();
  for (const row of rows) {
    if (typeof row.id === "string" && row.id.length > 0) out.add(row.id);
  }
  return out;
}

function asId(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

function nullIfMissing(
  row: Record<string, unknown>,
  key: string,
  allowed: Set<string>,
): Record<string, unknown> {
  const id = asId(row[key]);
  if (id != null && !allowed.has(id)) {
    return { ...row, [key]: null };
  }
  return row;
}

function keepIfPresent(
  row: Record<string, unknown>,
  key: string,
  allowed: Set<string>,
): boolean {
  const id = asId(row[key]);
  return id != null && allowed.has(id);
}

export type SanitizedBackupTables = {
  users: Record<string, unknown>[];
  units: Record<string, unknown>[];
  tenants: Record<string, unknown>[];
  workGroups: Record<string, unknown>[];
  userPermissions: Record<string, unknown>[];
  userWorkGroups: Record<string, unknown>[];
  receipts: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  legalExpenses: Record<string, unknown>[];
  employees: Record<string, unknown>[];
  employeeVacations: Record<string, unknown>[];
  maintenanceReports: Record<string, unknown>[];
  maintenanceIssueEvents: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  appSettings: Record<string, unknown>[];
  gananciasPeriods: Record<string, unknown>[];
  gananciasPeriodApts: Record<string, unknown>[];
  tenantRentRates: Record<string, unknown>[];
  emailDispatches: Record<string, unknown>[];
  tenantDocuments: Record<string, unknown>[];
};

/**
 * Drop or null FK fields that would break restore inserts.
 */
export function sanitizeBackupRows(input: {
  users: Record<string, unknown>[];
  units: Record<string, unknown>[];
  tenants: Record<string, unknown>[];
  workGroups: Record<string, unknown>[];
  userPermissions: Record<string, unknown>[];
  userWorkGroups: Record<string, unknown>[];
  receipts: Record<string, unknown>[];
  notifications: Record<string, unknown>[];
  legalExpenses: Record<string, unknown>[];
  employees?: Record<string, unknown>[];
  employeeVacations?: Record<string, unknown>[];
  maintenanceReports: Record<string, unknown>[];
  maintenanceIssueEvents: Record<string, unknown>[];
  auditLogs: Record<string, unknown>[];
  appSettings: Record<string, unknown>[];
  gananciasPeriods: Record<string, unknown>[];
  gananciasPeriodApts: Record<string, unknown>[];
  tenantRentRates?: Record<string, unknown>[];
  emailDispatches?: Record<string, unknown>[];
  tenantDocuments?: Record<string, unknown>[];
}): SanitizedBackupTables {
  const userIds = idSet(input.users);
  const tenantIds = idSet(input.tenants);
  const groupIds = idSet(input.workGroups);
  const reportIds = idSet(input.maintenanceReports);
  const periodIds = idSet(input.gananciasPeriods);
  const employeeIds = idSet(input.employees ?? []);

  const userPermissions = input.userPermissions
    .filter((row) => keepIfPresent(row, "userId", userIds))
    .filter((row) => {
      const key = row.permission;
      return typeof key === "string" && ALLOWED_PERMISSIONS.has(key);
    })
    .map((row) => nullIfMissing(row, "grantedByUserId", userIds));

  const userWorkGroups = input.userWorkGroups
    .filter(
      (row) =>
        keepIfPresent(row, "userId", userIds) &&
        keepIfPresent(row, "workGroupId", groupIds),
    )
    .map((row) => nullIfMissing(row, "assignedByUserId", userIds));

  const receipts = input.receipts
    .filter((row) => keepIfPresent(row, "tenantId", tenantIds))
    .map((row) => nullIfMissing(row, "createdByUserId", userIds));

  const notifications = input.notifications
    .filter((row) => {
      const tenantId = asId(row.tenantId);
      return tenantId == null || tenantIds.has(tenantId);
    })
    .map((row) => {
      let next = nullIfMissing(row, "createdByUserId", userIds);
      next = nullIfMissing(next, "statusChangedByUserId", userIds);
      return next;
    });

  const legalExpenses = input.legalExpenses
    .filter((row) => keepIfPresent(row, "tenantId", tenantIds))
    .map((row) => nullIfMissing(row, "createdByUserId", userIds));

  const employees = (input.employees ?? []).map((row) =>
    nullIfMissing(row, "createdByUserId", userIds),
  );

  const employeeVacations = (input.employeeVacations ?? []).filter((row) =>
    keepIfPresent(row, "employeeId", employeeIds),
  );

  const maintenanceReports = input.maintenanceReports.map((row) => {
    let next = nullIfMissing(row, "createdByUserId", userIds);
    const tenantId = asId(next.tenantId);
    if (tenantId != null && !tenantIds.has(tenantId)) {
      next = { ...next, tenantId: null };
    }
    return next;
  });

  // Export/schema use maintenanceId; older fixtures may still say reportId.
  const maintenanceIssueEvents = input.maintenanceIssueEvents
    .map((row) => {
      if (asId(row.maintenanceId) == null && asId(row.reportId) != null) {
        const { reportId, ...rest } = row;
        return { ...rest, maintenanceId: reportId };
      }
      return row;
    })
    .filter((row) => keepIfPresent(row, "maintenanceId", reportIds))
    .map((row) => nullIfMissing(row, "actorUserId", userIds));

  const auditLogs = input.auditLogs.map((row) =>
    nullIfMissing(row, "actorUserId", userIds),
  );

  const gananciasPeriodApts = input.gananciasPeriodApts.filter((row) =>
    keepIfPresent(row, "periodId", periodIds),
  );

  const tenantRentRates = (input.tenantRentRates ?? [])
    .filter((row) => keepIfPresent(row, "tenantId", tenantIds))
    .map((row) => nullIfMissing(row, "createdByUserId", userIds));

  const emailDispatches = (input.emailDispatches ?? []).filter((row) =>
    keepIfPresent(row, "tenantId", tenantIds),
  );

  const tenantDocuments = (input.tenantDocuments ?? [])
    .filter((row) => keepIfPresent(row, "tenantId", tenantIds))
    .filter((row) => {
      const mime = row.mimeType;
      return (
        typeof mime === "string" &&
        ExpedienteFileStore.allowedMimeTypes.has(mime)
      );
    })
    .map((row) => nullIfMissing(row, "createdByUserId", userIds));

  return {
    users: input.users,
    units: input.units,
    tenants: input.tenants,
    workGroups: input.workGroups,
    userPermissions,
    userWorkGroups,
    receipts,
    notifications,
    legalExpenses,
    employees,
    employeeVacations,
    maintenanceReports,
    maintenanceIssueEvents,
    auditLogs,
    appSettings: input.appSettings,
    gananciasPeriods: input.gananciasPeriods,
    gananciasPeriodApts,
    tenantRentRates,
    emailDispatches,
    tenantDocuments,
  };
}
