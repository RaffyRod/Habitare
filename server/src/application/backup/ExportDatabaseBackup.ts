import type { AuditLogRepository } from "../../domain/audit.js";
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

export type ExportDatabaseBackupInput = {
  actorUserId: string;
  actorUsername: string;
};

export type DatabaseBackupPayload = {
  format: "habitare-backup-v1";
  exportedAt: string;
  counts: Record<string, number>;
  tables: {
    tenants: unknown[];
    units: unknown[];
    receipts: unknown[];
    notifications: unknown[];
    legalExpenses: unknown[];
    employees: unknown[];
    maintenanceReports: unknown[];
    maintenanceIssueEvents: unknown[];
    users: unknown[];
    userPermissions: unknown[];
    workGroups: unknown[];
    userWorkGroups: unknown[];
    appSettings: unknown[];
    auditLogs: unknown[];
    gananciasPeriods: unknown[];
    gananciasPeriodApts: unknown[];
  };
};

/**
 * Full logical dump of Habitare tables for local restore / archival.
 */
export class ExportDatabaseBackup {
  constructor(
    private readonly db: Db["db"],
    private readonly audit: AuditLogRepository,
  ) {}

  async execute(
    input: ExportDatabaseBackupInput,
  ): Promise<DatabaseBackupPayload> {
    const [
      tenantRows,
      unitRows,
      receiptRows,
      notificationRows,
      legalExpenseRows,
      employeeRows,
      maintenanceRows,
      maintenanceEventRows,
      userRows,
      permissionRows,
      groupRows,
      membershipRows,
      settingsRows,
      auditRows,
      gananciasPeriodRows,
      gananciasAptRows,
    ] = await Promise.all([
      this.db.select().from(tenants),
      this.db.select().from(units),
      this.db.select().from(receipts),
      this.db.select().from(notifications),
      this.db.select().from(legalExpenses),
      this.db.select().from(employees),
      this.db.select().from(maintenanceReports),
      this.db.select().from(maintenanceIssueEvents),
      this.db.select().from(users),
      this.db.select().from(userPermissions),
      this.db.select().from(workGroups),
      this.db.select().from(userWorkGroups),
      this.db.select().from(appSettings),
      this.db.select().from(auditLogs),
      this.db.select().from(gananciasPeriods),
      this.db.select().from(gananciasPeriodApts),
    ]);

    const payload: DatabaseBackupPayload = {
      format: "habitare-backup-v1",
      exportedAt: new Date().toISOString(),
      counts: {
        tenants: tenantRows.length,
        units: unitRows.length,
        receipts: receiptRows.length,
        notifications: notificationRows.length,
        legalExpenses: legalExpenseRows.length,
        employees: employeeRows.length,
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
      },
      tables: {
        tenants: tenantRows,
        units: unitRows,
        receipts: receiptRows,
        notifications: notificationRows,
        legalExpenses: legalExpenseRows,
        employees: employeeRows,
        maintenanceReports: maintenanceRows,
        maintenanceIssueEvents: maintenanceEventRows,
        users: userRows,
        userPermissions: permissionRows,
        workGroups: groupRows,
        userWorkGroups: membershipRows,
        appSettings: settingsRows,
        auditLogs: auditRows,
        gananciasPeriods: gananciasPeriodRows,
        gananciasPeriodApts: gananciasAptRows,
      },
    };

    await this.audit.create({
      actorUserId: input.actorUserId,
      actorUsername: input.actorUsername,
      action: "create",
      entityType: "settings",
      entityId: input.actorUserId,
      summary: `Generó backup local (${tenantRows.length} inquilinos, ${receiptRows.length} recibos)`,
      metadata: { counts: payload.counts },
    });

    return payload;
  }
}
