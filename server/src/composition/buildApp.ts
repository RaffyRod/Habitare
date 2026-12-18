import path from "path";
import { GetCurrentUser } from "../application/auth/GetCurrentUser.js";
import { LoginUser } from "../application/auth/LoginUser.js";
import { ListAuditLogs } from "../application/audit/ListAuditLogs.js";
import { RecordAudit } from "../application/audit/RecordAudit.js";
import { CreateEmployee } from "../application/employees/CreateEmployee.js";
import { CreateEmployeeVacation } from "../application/employees/CreateEmployeeVacation.js";
import { DeleteEmployee } from "../application/employees/DeleteEmployee.js";
import { DeleteEmployeeVacation } from "../application/employees/DeleteEmployeeVacation.js";
import { ListEmployeeVacations } from "../application/employees/ListEmployeeVacations.js";
import { ListEmployees } from "../application/employees/ListEmployees.js";
import { UpdateEmployee } from "../application/employees/UpdateEmployee.js";
import { UpdateEmployeeVacation } from "../application/employees/UpdateEmployeeVacation.js";
import { GetGanancias } from "../application/ganancias/GetGanancias.js";
import { CreateLegalExpense } from "../application/legalExpenses/CreateLegalExpense.js";
import { DeleteLegalExpense } from "../application/legalExpenses/DeleteLegalExpense.js";
import { ListLegalExpenses } from "../application/legalExpenses/ListLegalExpenses.js";
import { UpdateLegalExpense } from "../application/legalExpenses/UpdateLegalExpense.js";
import { CreateMaintenanceReport } from "../application/maintenance/CreateMaintenanceReport.js";
import { DeleteMaintenanceReport } from "../application/maintenance/DeleteMaintenanceReport.js";
import { ListMaintenanceIssueHistory } from "../application/maintenance/ListMaintenanceIssueHistory.js";
import { ListMaintenanceReports } from "../application/maintenance/ListMaintenanceReports.js";
import { UpdateMaintenanceReport } from "../application/maintenance/UpdateMaintenanceReport.js";
import { CreateNotification } from "../application/notifications/CreateNotification.js";
import { GetNotification } from "../application/notifications/GetNotification.js";
import { ListNotifications } from "../application/notifications/ListNotifications.js";
import { UpdateMoraStatus } from "../application/notifications/UpdateMoraStatus.js";
import { UpdateNotification } from "../application/notifications/UpdateNotification.js";
import { GetMoraPercent } from "../application/settings/GetMoraPercent.js";
import { UpdateMoraPercent } from "../application/settings/UpdateMoraPercent.js";
import { GetMailSettings } from "../application/settings/GetMailSettings.js";
import { UpdateMailSettings } from "../application/settings/UpdateMailSettings.js";
import { RunPaymentEmailJobs } from "../application/mail/RunPaymentEmailJobs.js";
import { PostgresEmailDispatchRepository } from "../infrastructure/db/PostgresEmailDispatchRepository.js";
import { CreateDocumentVerification } from "../application/documentVerifications/CreateDocumentVerification.js";
import { CreateReceipt } from "../application/receipts/CreateReceipt.js";
import { GetNextReceiptNumber } from "../application/receipts/GetNextReceiptNumber.js";
import { GetReceipt } from "../application/receipts/GetReceipt.js";
import { ListReceipts } from "../application/receipts/ListReceipts.js";
import { UpdateReceipt } from "../application/receipts/UpdateReceipt.js";
import { VoidReceipt } from "../application/receipts/VoidReceipt.js";
import { ListReceiptPeriods } from "../application/receipts/ListReceiptPeriods.js";
import { PostgresDocumentVerificationRepository } from "../infrastructure/db/PostgresDocumentVerificationRepository.js";
import { AdjustTenantRent } from "../application/tenants/AdjustTenantRent.js";
import { CreateTenant } from "../application/tenants/CreateTenant.js";
import { DeactivateTenant } from "../application/tenants/DeactivateTenant.js";
import { ReactivateTenant } from "../application/tenants/ReactivateTenant.js";
import { ListTenants } from "../application/tenants/ListTenants.js";
import { UpdateTenant } from "../application/tenants/UpdateTenant.js";
import { CreateUnit } from "../application/units/CreateUnit.js";
import { ListUnits } from "../application/units/ListUnits.js";
import { UpdateUnit } from "../application/units/UpdateUnit.js";
import { DeleteUnit } from "../application/units/DeleteUnit.js";
import { CreateUser } from "../application/users/CreateUser.js";
import { ListUsers } from "../application/users/ListUsers.js";
import { SetUserPermissions } from "../application/users/SetUserPermissions.js";
import { UpdateOwnProfile } from "../application/users/UpdateOwnProfile.js";
import { AssignUserToGroup } from "../application/workGroups/AssignUserToGroup.js";
import { CreateWorkGroup } from "../application/workGroups/CreateWorkGroup.js";
import { ListWorkGroups } from "../application/workGroups/ListWorkGroups.js";
import { ImportTenants } from "../application/import/ImportTenants.js";
import { ExportDatabaseBackup } from "../application/backup/ExportDatabaseBackup.js";
import { RestoreDatabaseBackup } from "../application/backup/RestoreDatabaseBackup.js";
import { ListTenantDocuments } from "../application/tenantDocuments/ListTenantDocuments.js";
import { CreateTenantDocument } from "../application/tenantDocuments/CreateTenantDocument.js";
import { DeleteTenantDocument } from "../application/tenantDocuments/DeleteTenantDocument.js";
import { GetTenantDocumentFile } from "../application/tenantDocuments/GetTenantDocumentFile.js";
import { PostgresTenantDocumentRepository } from "../infrastructure/db/PostgresTenantDocumentRepository.js";
import { ExpedienteFileStore } from "../infrastructure/files/ExpedienteFileStore.js";
import type { Env } from "../infrastructure/config/env.js";
import { createDb } from "../infrastructure/db/client.js";
import { PostgresAuditRepository } from "../infrastructure/db/PostgresAuditRepository.js";
import { PostgresGananciasSnapshotRepository } from "../infrastructure/db/PostgresGananciasSnapshotRepository.js";
import { PostgresEmployeeRepository } from "../infrastructure/db/PostgresEmployeeRepository.js";
import { PostgresEmployeeVacationRepository } from "../infrastructure/db/PostgresEmployeeVacationRepository.js";
import { PostgresLegalExpenseRepository } from "../infrastructure/db/PostgresLegalExpenseRepository.js";
import { PostgresMaintenanceRepository } from "../infrastructure/db/PostgresMaintenanceRepository.js";
import { PostgresNotificationRepository } from "../infrastructure/db/PostgresNotificationRepository.js";
import { PostgresReceiptRepository } from "../infrastructure/db/PostgresReceiptRepository.js";
import { PostgresTenantRepository } from "../infrastructure/db/PostgresTenantRepository.js";
import { PostgresTenantRentRateRepository } from "../infrastructure/db/PostgresTenantRentRateRepository.js";
import { PostgresUnitRepository } from "../infrastructure/db/PostgresUnitRepository.js";
import { PostgresUserPermissionRepository } from "../infrastructure/db/PostgresUserPermissionRepository.js";
import { PostgresUserRepository } from "../infrastructure/db/PostgresUserRepository.js";
import { PostgresWorkGroupRepository } from "../infrastructure/db/PostgresWorkGroupRepository.js";
import { Argon2PasswordHasher } from "../infrastructure/security/Argon2PasswordHasher.js";
import { createServer, type AppServices } from "../http/createServer.js";

/**
 * Composition root — wires ports to adapters (DIP).
 */
export async function buildApp(env: Env) {
  const { db, client } = createDb(env.DATABASE_URL);
  const userRepo = new PostgresUserRepository(db);
  const tenantRepo = new PostgresTenantRepository(db);

  const expedienteDir =
    env.HABITARE_EXPEDIENTE_DIR ??
    path.join(process.cwd(), ".data", "expedientes");
  const expedienteFileStore = new ExpedienteFileStore(expedienteDir);
  const tenantDocumentRepo = new PostgresTenantDocumentRepository(db);
  const tenantRentRateRepo = new PostgresTenantRentRateRepository(db);
  const receiptRepo = new PostgresReceiptRepository(db);
  const notificationRepo = new PostgresNotificationRepository(db);
  const workGroupRepo = new PostgresWorkGroupRepository(db);
  const auditRepo = new PostgresAuditRepository(db);
  const maintenanceRepo = new PostgresMaintenanceRepository(db);
  const legalExpenseRepo = new PostgresLegalExpenseRepository(db);
  const employeeRepo = new PostgresEmployeeRepository(db);
  const employeeVacationRepo = new PostgresEmployeeVacationRepository(db);
  const gananciasSnapshotRepo = new PostgresGananciasSnapshotRepository(db);
  const unitRepo = new PostgresUnitRepository(db);
  const userPermissionRepo = new PostgresUserPermissionRepository(db);
  const emailDispatchRepo = new PostgresEmailDispatchRepository(db);
  const documentVerificationRepo = new PostgresDocumentVerificationRepository(
    db,
  );
  const passwords = new Argon2PasswordHasher();
  const runPaymentEmailJobs = new RunPaymentEmailJobs(
    db,
    tenantRepo,
    receiptRepo,
    emailDispatchRepo,
  );

  // Temporary token signer until Fastify JWT is registered; replaced below.
  const deferred: { sign: (p: unknown) => Promise<string> } = {
    sign: async () => {
      throw new Error("JWT not ready");
    },
  };

  const loginUser = new LoginUser(userRepo, passwords, {
    sign: (payload) => deferred.sign(payload),
    verify: async () => {
      throw new Error("Use Fastify preHandler for verify");
    },
  });

  const getGanancias = new GetGanancias(
    tenantRepo,
    receiptRepo,
    maintenanceRepo,
    legalExpenseRepo,
    employeeRepo,
    gananciasSnapshotRepo,
    tenantRentRateRepo,
  );
  const afterMoneyMove = (year: number, month: number) =>
    getGanancias.refreshAfterMoneyMove(year, month);

  const services: AppServices = {
    loginUser,
    getCurrentUser: new GetCurrentUser(userRepo),
    updateOwnProfile: new UpdateOwnProfile(userRepo, passwords, auditRepo),
    listTenants: new ListTenants(tenantRepo, tenantRentRateRepo),
    createTenant: new CreateTenant(tenantRepo, unitRepo, tenantRentRateRepo),
    updateTenant: new UpdateTenant(tenantRepo, receiptRepo),
    adjustTenantRent: new AdjustTenantRent(
      tenantRepo,
      tenantRentRateRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
    ),
    deactivateTenant: new DeactivateTenant(
      tenantRepo,
      userRepo,
      passwords,
      auditRepo,
      unitRepo,
    ),
    reactivateTenant: new ReactivateTenant(
      tenantRepo,
      userRepo,
      passwords,
      auditRepo,
    ),
    getNextReceiptNumber: new GetNextReceiptNumber(
      tenantRepo,
      receiptRepo,
      "Moreta Reyes",
    ),
    getReceipt: new GetReceipt(receiptRepo),
    listReceipts: new ListReceipts(receiptRepo),
    listReceiptPeriods: new ListReceiptPeriods(receiptRepo),
    createNotification: new CreateNotification(tenantRepo, notificationRepo),
    getNotification: new GetNotification(notificationRepo),
    listNotifications: new ListNotifications(notificationRepo),
    updateNotification: new UpdateNotification(
      notificationRepo,
      userRepo,
      passwords,
      auditRepo,
    ),
    updateMoraStatus: new UpdateMoraStatus(
      notificationRepo,
      userRepo,
      passwords,
      auditRepo,
    ),
    getMoraPercent: new GetMoraPercent(db),
    updateMoraPercent: new UpdateMoraPercent(
      db,
      userRepo,
      passwords,
      auditRepo,
    ),
    getMailSettings: new GetMailSettings(db),
    updateMailSettings: new UpdateMailSettings(
      db,
      userRepo,
      passwords,
      auditRepo,
    ),
    runPaymentEmailJobs,
    listUsers: new ListUsers(userRepo),
    createUser: new CreateUser(
      userRepo,
      passwords,
      auditRepo,
      userPermissionRepo,
    ),
    setUserPermissions: new SetUserPermissions(
      userRepo,
      userPermissionRepo,
      auditRepo,
    ),
    listWorkGroups: new ListWorkGroups(workGroupRepo),
    createWorkGroup: new CreateWorkGroup(workGroupRepo, auditRepo),
    assignUserToGroup: new AssignUserToGroup(
      workGroupRepo,
      userRepo,
      auditRepo,
    ),
    listAuditLogs: new ListAuditLogs(auditRepo),
    recordAudit: new RecordAudit(auditRepo),
    getGanancias,
    createReceipt: new CreateReceipt(tenantRepo, receiptRepo, afterMoneyMove),
    updateReceipt: new UpdateReceipt(
      receiptRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
    ),
    voidReceipt: new VoidReceipt(
      receiptRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
      documentVerificationRepo,
    ),
    createDocumentVerification: new CreateDocumentVerification(
      db,
      documentVerificationRepo,
    ),
    documentVerifications: documentVerificationRepo,
    listMaintenanceReports: new ListMaintenanceReports(maintenanceRepo),
    createMaintenanceReport: new CreateMaintenanceReport(
      maintenanceRepo,
      tenantRepo,
      auditRepo,
      afterMoneyMove,
    ),
    updateMaintenanceReport: new UpdateMaintenanceReport(
      maintenanceRepo,
      auditRepo,
      afterMoneyMove,
    ),
    listMaintenanceIssueHistory: new ListMaintenanceIssueHistory(
      maintenanceRepo,
    ),
    deleteMaintenanceReport: new DeleteMaintenanceReport(
      maintenanceRepo,
      auditRepo,
      afterMoneyMove,
    ),
    listLegalExpenses: new ListLegalExpenses(legalExpenseRepo),
    createLegalExpense: new CreateLegalExpense(
      legalExpenseRepo,
      tenantRepo,
      auditRepo,
      afterMoneyMove,
    ),
    updateLegalExpense: new UpdateLegalExpense(
      legalExpenseRepo,
      tenantRepo,
      auditRepo,
      afterMoneyMove,
    ),
    deleteLegalExpense: new DeleteLegalExpense(
      legalExpenseRepo,
      tenantRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
    ),
    listEmployees: new ListEmployees(employeeRepo),
    createEmployee: new CreateEmployee(employeeRepo, auditRepo, afterMoneyMove),
    updateEmployee: new UpdateEmployee(
      employeeRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
    ),
    deleteEmployee: new DeleteEmployee(
      employeeRepo,
      userRepo,
      passwords,
      auditRepo,
      afterMoneyMove,
    ),
    listEmployeeVacations: new ListEmployeeVacations(employeeVacationRepo),
    createEmployeeVacation: new CreateEmployeeVacation(
      employeeVacationRepo,
      employeeRepo,
      auditRepo,
    ),
    updateEmployeeVacation: new UpdateEmployeeVacation(
      employeeVacationRepo,
      employeeRepo,
      auditRepo,
    ),
    deleteEmployeeVacation: new DeleteEmployeeVacation(
      employeeVacationRepo,
      employeeRepo,
      auditRepo,
    ),
    listUnits: new ListUnits(unitRepo, tenantRepo),
    createUnit: new CreateUnit(unitRepo, auditRepo),
    updateUnit: new UpdateUnit(unitRepo, auditRepo),
    deleteUnit: new DeleteUnit(
      unitRepo,
      tenantRepo,
      userRepo,
      passwords,
      auditRepo,
    ),
    importTenants: new ImportTenants(
      tenantRepo,
      unitRepo,
      auditRepo,
      tenantRentRateRepo,
      afterMoneyMove,
    ),
    exportDatabaseBackup: new ExportDatabaseBackup(
      db,
      auditRepo,
      expedienteFileStore,
    ),
    restoreDatabaseBackup: new RestoreDatabaseBackup(db, auditRepo),
    expedienteFileStore,
    userPermissions: userPermissionRepo,
    listTenantDocuments: new ListTenantDocuments(tenantDocumentRepo),
    createTenantDocument: new CreateTenantDocument(
      tenantDocumentRepo,
      tenantRepo,
      expedienteFileStore,
      auditRepo,
    ),
    deleteTenantDocument: new DeleteTenantDocument(
      tenantDocumentRepo,
      expedienteFileStore,
      auditRepo,
    ),
    getTenantDocumentFile: new GetTenantDocumentFile(
      tenantDocumentRepo,
      expedienteFileStore,
    ),
  };

  const app = await createServer(env, services);
  deferred.sign = async (payload) => app.jwt.sign(payload as never);

  return {
    app,
    client,
    runPaymentEmailJobs,
    async close() {
      await app.close();
      await client.end();
    },
  };
}
