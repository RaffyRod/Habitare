import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import jwt from "@fastify/jwt";
import rateLimit from "@fastify/rate-limit";
import fs from "node:fs";
import Fastify, {
  type FastifyInstance,
  type FastifyReply,
  type FastifyRequest,
} from "fastify";
import {
  ConflictError,
  DomainError,
  ForbiddenError,
  NotFoundError,
  ValidationError,
} from "../domain/errors.js";
import { mapHttpError } from "./mapHttpError.js";
import type { LoginUser } from "../application/auth/LoginUser.js";
import type { GetCurrentUser } from "../application/auth/GetCurrentUser.js";
import type { ListAuditLogs } from "../application/audit/ListAuditLogs.js";
import type { RecordAudit } from "../application/audit/RecordAudit.js";
import type { CreateEmployee } from "../application/employees/CreateEmployee.js";
import type { CreateEmployeeVacation } from "../application/employees/CreateEmployeeVacation.js";
import type { DeleteEmployee } from "../application/employees/DeleteEmployee.js";
import type { DeleteEmployeeVacation } from "../application/employees/DeleteEmployeeVacation.js";
import type { ListEmployeeVacations } from "../application/employees/ListEmployeeVacations.js";
import type { ListEmployees } from "../application/employees/ListEmployees.js";
import type { UpdateEmployee } from "../application/employees/UpdateEmployee.js";
import type { UpdateEmployeeVacation } from "../application/employees/UpdateEmployeeVacation.js";
import type { GetGanancias } from "../application/ganancias/GetGanancias.js";
import type { CreateLegalExpense } from "../application/legalExpenses/CreateLegalExpense.js";
import type { DeleteLegalExpense } from "../application/legalExpenses/DeleteLegalExpense.js";
import type { ListLegalExpenses } from "../application/legalExpenses/ListLegalExpenses.js";
import type { UpdateLegalExpense } from "../application/legalExpenses/UpdateLegalExpense.js";
import type { CreateMaintenanceReport } from "../application/maintenance/CreateMaintenanceReport.js";
import type { DeleteMaintenanceReport } from "../application/maintenance/DeleteMaintenanceReport.js";
import type { ListMaintenanceReports } from "../application/maintenance/ListMaintenanceReports.js";
import type { ListMaintenanceIssueHistory } from "../application/maintenance/ListMaintenanceIssueHistory.js";
import type { UpdateMaintenanceReport } from "../application/maintenance/UpdateMaintenanceReport.js";
import type { CreateNotification } from "../application/notifications/CreateNotification.js";
import type { GetNotification } from "../application/notifications/GetNotification.js";
import type { ListNotifications } from "../application/notifications/ListNotifications.js";
import type { UpdateMoraStatus } from "../application/notifications/UpdateMoraStatus.js";
import type { UpdateNotification } from "../application/notifications/UpdateNotification.js";
import type { GetMoraPercent } from "../application/settings/GetMoraPercent.js";
import type { UpdateMoraPercent } from "../application/settings/UpdateMoraPercent.js";
import type { GetMailSettings } from "../application/settings/GetMailSettings.js";
import type { UpdateMailSettings } from "../application/settings/UpdateMailSettings.js";
import type { RunPaymentEmailJobs } from "../application/mail/RunPaymentEmailJobs.js";
import type { CreateDocumentVerification } from "../application/documentVerifications/CreateDocumentVerification.js";
import { buildVerifyHtml } from "../application/documentVerifications/buildVerifyHtml.js";
import { buildOfflineVerifyPayload } from "../application/documentVerifications/offlineVerifyPayload.js";
import type { CreateReceipt } from "../application/receipts/CreateReceipt.js";
import type { GetNextReceiptNumber } from "../application/receipts/GetNextReceiptNumber.js";
import type { GetReceipt } from "../application/receipts/GetReceipt.js";
import type { ListReceipts } from "../application/receipts/ListReceipts.js";
import type { ListReceiptPeriods } from "../application/receipts/ListReceiptPeriods.js";
import type { UpdateReceipt } from "../application/receipts/UpdateReceipt.js";
import type { VoidReceipt } from "../application/receipts/VoidReceipt.js";
import type { DocumentVerificationRepository } from "../domain/documentVerification.js";
import type { AdjustTenantRent } from "../application/tenants/AdjustTenantRent.js";
import type { ListTenants } from "../application/tenants/ListTenants.js";
import type { CreateTenant } from "../application/tenants/CreateTenant.js";
import type { DeactivateTenant } from "../application/tenants/DeactivateTenant.js";
import type { ReactivateTenant } from "../application/tenants/ReactivateTenant.js";
import type { UpdateTenant } from "../application/tenants/UpdateTenant.js";
import type { UpdateOwnProfile } from "../application/users/UpdateOwnProfile.js";
import type { CreateUnit } from "../application/units/CreateUnit.js";
import type { ListUnits } from "../application/units/ListUnits.js";
import type { UpdateUnit } from "../application/units/UpdateUnit.js";
import type { DeleteUnit } from "../application/units/DeleteUnit.js";
import type { CreateUser } from "../application/users/CreateUser.js";
import type { ListUsers } from "../application/users/ListUsers.js";
import type { SetUserPermissions } from "../application/users/SetUserPermissions.js";
import type { AssignUserToGroup } from "../application/workGroups/AssignUserToGroup.js";
import type { CreateWorkGroup } from "../application/workGroups/CreateWorkGroup.js";
import type { ListWorkGroups } from "../application/workGroups/ListWorkGroups.js";
import type { ImportTenants } from "../application/import/ImportTenants.js";
import type { ExportDatabaseBackup } from "../application/backup/ExportDatabaseBackup.js";
import type { RestoreDatabaseBackup } from "../application/backup/RestoreDatabaseBackup.js";
import type { ListTenantDocuments } from "../application/tenantDocuments/ListTenantDocuments.js";
import type { CreateTenantDocument } from "../application/tenantDocuments/CreateTenantDocument.js";
import type { DeleteTenantDocument } from "../application/tenantDocuments/DeleteTenantDocument.js";
import type { GetTenantDocumentFile } from "../application/tenantDocuments/GetTenantDocumentFile.js";
import type { ExpedienteFileStore } from "../infrastructure/files/ExpedienteFileStore.js";
import type { Env } from "../infrastructure/config/env.js";
import { PERMISSION_CATALOG } from "../domain/permissionCatalog.js";
import type { PermissionKey } from "../domain/permissionCatalog.js";
import {
  assertHasAnyPermission,
  assertHasPermission,
  effectivePermissions,
} from "../domain/permissions.js";
import type { AuthTokenPayload } from "../domain/security.js";
import { isPrivilegedAdmin, type UserRole } from "../domain/user.js";
import type { UserPermissionRepository } from "../domain/userPermission.js";
import { z } from "zod";
import {
  assignUserToGroupBodySchema,
  createEmployeeBodySchema,
  createEmployeeVacationBodySchema,
  createLegalExpenseBodySchema,
  createMaintenanceBodySchema,
  createNotificationBodySchema,
  updateMoraPercentBodySchema,
  updateMailSettingsBodySchema,
  updateMoraStatusBodySchema,
  createDocumentVerificationBodySchema,
  createReceiptBodySchema,
  adjustTenantRentBodySchema,
  createTenantBodySchema,
  createUnitBodySchema,
  createUserBodySchema,
  createWorkGroupBodySchema,
  deactivateTenantBodySchema,
  reactivateTenantBodySchema,
  deleteEmployeeBodySchema,
  deleteLegalExpenseBodySchema,
  importTenantsBodySchema,
  restoreBackupBodySchema,
  loginBodySchema,
  setUserPermissionsBodySchema,
  updateEmployeeBodySchema,
  updateEmployeeVacationBodySchema,
  updateLegalExpenseBodySchema,
  updateMaintenanceBodySchema,
  updateOwnProfileBodySchema,
  updateNotificationBodySchema,
  updateReceiptBodySchema,
  voidReceiptBodySchema,
  updateTenantBodySchema,
  updateUnitBodySchema,
  deleteUnitBodySchema,
  createTenantDocumentBodySchema,
  parseUuidParam,
} from "./schemas.js";

export type AppServices = {
  loginUser: LoginUser;
  getCurrentUser: GetCurrentUser;
  updateOwnProfile: UpdateOwnProfile;
  listTenants: ListTenants;
  createTenant: CreateTenant;
  updateTenant: UpdateTenant;
  adjustTenantRent: AdjustTenantRent;
  deactivateTenant: DeactivateTenant;
  reactivateTenant: ReactivateTenant;
  getNextReceiptNumber: GetNextReceiptNumber;
  createReceipt: CreateReceipt;
  updateReceipt: UpdateReceipt;
  voidReceipt: VoidReceipt;
  createDocumentVerification: CreateDocumentVerification;
  documentVerifications: DocumentVerificationRepository;
  getReceipt: GetReceipt;
  listReceipts: ListReceipts;
  listReceiptPeriods: ListReceiptPeriods;
  createNotification: CreateNotification;
  updateNotification: UpdateNotification;
  updateMoraStatus: UpdateMoraStatus;
  getMoraPercent: GetMoraPercent;
  updateMoraPercent: UpdateMoraPercent;
  getMailSettings: GetMailSettings;
  updateMailSettings: UpdateMailSettings;
  runPaymentEmailJobs: RunPaymentEmailJobs;
  getNotification: GetNotification;
  listNotifications: ListNotifications;
  listUsers: ListUsers;
  createUser: CreateUser;
  setUserPermissions: SetUserPermissions;
  listWorkGroups: ListWorkGroups;
  createWorkGroup: CreateWorkGroup;
  assignUserToGroup: AssignUserToGroup;
  listAuditLogs: ListAuditLogs;
  recordAudit: RecordAudit;
  getGanancias: GetGanancias;
  listMaintenanceReports: ListMaintenanceReports;
  createMaintenanceReport: CreateMaintenanceReport;
  updateMaintenanceReport: UpdateMaintenanceReport;
  listMaintenanceIssueHistory: ListMaintenanceIssueHistory;
  deleteMaintenanceReport: DeleteMaintenanceReport;
  listLegalExpenses: ListLegalExpenses;
  createLegalExpense: CreateLegalExpense;
  updateLegalExpense: UpdateLegalExpense;
  deleteLegalExpense: DeleteLegalExpense;
  listEmployees: ListEmployees;
  createEmployee: CreateEmployee;
  updateEmployee: UpdateEmployee;
  deleteEmployee: DeleteEmployee;
  listEmployeeVacations: ListEmployeeVacations;
  createEmployeeVacation: CreateEmployeeVacation;
  updateEmployeeVacation: UpdateEmployeeVacation;
  deleteEmployeeVacation: DeleteEmployeeVacation;
  listUnits: ListUnits;
  createUnit: CreateUnit;
  updateUnit: UpdateUnit;
  deleteUnit: DeleteUnit;
  importTenants: ImportTenants;
  exportDatabaseBackup: ExportDatabaseBackup;
  restoreDatabaseBackup: RestoreDatabaseBackup;
  userPermissions: UserPermissionRepository;
  listTenantDocuments: ListTenantDocuments;
  createTenantDocument: CreateTenantDocument;
  deleteTenantDocument: DeleteTenantDocument;
  getTenantDocumentFile: GetTenantDocumentFile;
  expedienteFileStore: ExpedienteFileStore;
};

declare module "@fastify/jwt" {
  interface FastifyJWT {
    payload: AuthTokenPayload;
    user: AuthTokenPayload;
  }
}

declare module "fastify" {
  interface FastifyRequest {
    permissions: PermissionKey[];
  }
}

function isJwtExpiredError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const code = "code" in err ? String(err.code) : "";
  if (/EXPIRED/i.test(code)) return true;
  const message = "message" in err ? String(err.message) : "";
  return /expired|expirado/i.test(message);
}

async function authenticate(
  request: FastifyRequest,
  reply: FastifyReply,
): Promise<void> {
  try {
    // Small skew tolerance: OS clock can jump a few seconds after wake/sleep.
    await request.jwtVerify({ clockTolerance: 120 });
  } catch (err) {
    await reply.code(401).send({
      error: "UNAUTHORIZED",
      message: isJwtExpiredError(err)
        ? "Sesión expirada. Vuelve a iniciar sesión."
        : "Token inválido",
    });
  }
}

function serializeUser(user: {
  id: string;
  username: string;
  displayName: string;
  email: string | null;
  role: UserRole | string;
  isActive: boolean;
  permissions?: PermissionKey[];
  createdAt: Date;
  updatedAt: Date;
}) {
  const role = user.role as UserRole;
  return {
    id: user.id,
    username: user.username,
    displayName: user.displayName,
    email: user.email,
    role,
    isActive: user.isActive,
    permissions: effectivePermissions(role, user.permissions ?? []),
    createdAt: user.createdAt.toISOString(),
    updatedAt: user.updatedAt.toISOString(),
  };
}

function holder(request: FastifyRequest) {
  return { role: request.user.role, permissions: request.permissions };
}

export async function createServer(
  env: Env,
  services: AppServices,
): Promise<FastifyInstance> {
  const app = Fastify({
    logger: env.NODE_ENV !== "test",
    trustProxy: false,
  });

  await app.register(helmet, {
    global: true,
    contentSecurityPolicy: false,
  });

  await app.register(cors, {
    origin: ["http://127.0.0.1:5173", "http://localhost:5173"],
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Authorization", "Content-Type", "Accept"],
  });

  // Hostile Playwright waves (CI / local attack) share one IP → false 429 storms.
  const e2eRelaxedRateLimit =
    process.env.CI === "true" ||
    process.env.CI === "1" ||
    process.env.HABITARE_E2E === "1";
  await app.register(rateLimit, {
    // Desktop/local API: headroom for SPA + Playwright without false 429 storms.
    max: e2eRelaxedRateLimit ? 100_000 : 1_000,
    timeWindow: "1 minute",
    allowList: (request) => request.url.split("?")[0] === "/health",
  });

  await app.register(jwt, {
    secret: env.JWT_SECRET,
    sign: { expiresIn: env.JWT_EXPIRES_IN },
    verify: { clockTolerance: 120 },
  });

  async function attachPermissions(
    request: FastifyRequest,
    _reply: FastifyReply,
  ): Promise<void> {
    if (!request.user) {
      request.permissions = [];
      return;
    }
    if (request.user.role === "admin" || request.user.role === "super_admin") {
      request.permissions = effectivePermissions(
        request.user.role as UserRole,
        [],
      );
      return;
    }
    const grants = await services.userPermissions.listForUser(request.user.sub);
    request.permissions = effectivePermissions(request.user.role, grants);
  }

  const auth = [authenticate, attachPermissions];

  app.setErrorHandler((error, _request, reply) => {
    if (error instanceof DomainError) {
      const details =
        error instanceof ConflictError ? error.details : undefined;
      reply.code(error.statusCode).send({
        error: error.code,
        message: error.message,
        ...(details ? { details } : {}),
      });
      return;
    }
    if (error instanceof z.ZodError) {
      const first = error.issues[0];
      reply.code(400).send({
        error: "VALIDATION",
        message: first?.message || "Solicitud inválida",
        details: error.issues.map((issue) => ({
          path: issue.path.join("."),
          message: issue.message,
        })),
      });
      return;
    }
    const pgCode =
      typeof error === "object" &&
      error &&
      "code" in error &&
      typeof (error as { code?: unknown }).code === "string"
        ? (error as { code: string }).code
        : null;
    if (pgCode === "23505") {
      reply.code(409).send({
        error: "CONFLICT",
        message: "Ya existe un registro activo en conflicto",
      });
      return;
    }
    const mapped = mapHttpError(
      error as { statusCode?: number; message?: string },
    );
    if (mapped.statusCode >= 500) {
      app.log.error(error);
    }
    reply.code(mapped.statusCode).send(mapped.body);
  });

  app.get("/health", async () => ({
    ok: true,
    service: "habitare-api",
    bind: `${env.API_HOST}:${env.API_PORT}`,
  }));

  /** Public veracity card (QR target). */
  app.get("/v/:token", async (request, reply) => {
    const token = String(
      (request.params as { token?: string }).token ?? "",
    ).trim();
    if (!/^[a-z0-9_-]{6,16}$/i.test(token)) {
      reply
        .code(404)
        .type("text/html; charset=utf-8")
        .send(
          "<!doctype html><title>No encontrado</title><p>Documento no encontrado.</p>",
        );
      return;
    }
    const row = await services.documentVerifications.findByToken(token);
    if (!row) {
      reply
        .code(404)
        .type("text/html; charset=utf-8")
        .send(
          "<!doctype html><title>No encontrado</title><p>Documento no encontrado.</p>",
        );
      return;
    }
    reply.type("text/html; charset=utf-8").send(buildVerifyHtml(row));
  });

  app.get("/api/document-verifications/:token", async (request, reply) => {
    const token = String(
      (request.params as { token?: string }).token ?? "",
    ).trim();
    const row = await services.documentVerifications.findByToken(token);
    if (!row) throw new NotFoundError("Verificación no encontrada");
    reply.send({
      token: row.token,
      docKind: row.docKind,
      docNumber: row.docNumber,
      companyName: row.companyName,
      periodLabel: row.periodLabel,
      apartment: row.apartment,
      amountFormatted: row.amountFormatted,
      payStatus: row.payStatus,
      generatedAt: row.generatedAt.toISOString(),
      printedAt: row.printedAt.toISOString(),
      printedByDisplay: row.printedByDisplay,
      printedByUsername: row.printedByUsername,
      fingerprint: row.fingerprint,
      status: row.status,
      voidedAt: row.voidedAt?.toISOString() ?? null,
    });
  });

  app.post(
    "/api/document-verifications",
    { preHandler: auth },
    async (request, reply) => {
      const body = createDocumentVerificationBodySchema.parse(request.body);
      const actor = await services.getCurrentUser.execute(request.user.sub);
      const row = await services.createDocumentVerification.execute({
        ...body,
        printedByUserId: actor.id,
        printedByDisplay: actor.displayName,
        printedByUsername: actor.username,
      });
      const host =
        env.API_HOST === "0.0.0.0" || env.API_HOST === "::"
          ? "127.0.0.1"
          : env.API_HOST;
      const verifyUrl = `http://${host}:${env.API_PORT}/v/${row.token}`;
      const offlineText = buildOfflineVerifyPayload(row);
      reply.code(201).send({
        id: row.id,
        token: row.token,
        fingerprint: row.fingerprint,
        offlineText,
        verifyUrl,
        status: row.status,
        docKind: row.docKind,
        docNumber: row.docNumber,
        companyName: row.companyName,
        periodLabel: row.periodLabel,
        apartment: row.apartment,
        amountFormatted: row.amountFormatted,
        payStatus: row.payStatus,
        generatedAt: row.generatedAt.toISOString(),
        printedByDisplay: row.printedByDisplay,
        printedByUsername: row.printedByUsername,
      });
    },
  );

  app.post(
    "/api/auth/login",
    {
      config: {
        rateLimit: {
          // Local desktop API; keep headroom for Playwright E2E login per test.
          max: e2eRelaxedRateLimit ? 100_000 : 120,
          timeWindow: "1 minute",
        },
      },
    },
    async (request, reply) => {
      const body = loginBodySchema.parse(request.body);
      const session = await services.loginUser.execute(body);
      await services.recordAudit.execute({
        actorUserId: session.user.id,
        actorUsername: session.user.username,
        action: "login",
        entityType: "user",
        entityId: session.user.id,
        summary: `Inicio de sesión: ${session.user.username}`,
      });
      reply.send(session);
    },
  );

  app.get("/api/permissions/catalog", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "users.manage");
    return { items: PERMISSION_CATALOG };
  });

  app.get("/api/auth/me", { preHandler: auth }, async (request) => {
    const user = await services.getCurrentUser.execute(request.user.sub);
    return serializeUser(user);
  });

  app.patch("/api/auth/me", { preHandler: auth }, async (request) => {
    const body = updateOwnProfileBodySchema.parse(request.body);
    const user = await services.updateOwnProfile.execute({
      userId: request.user.sub,
      actorUsername: request.user.username,
      username: body.username,
      displayName: body.displayName,
      email: body.email,
      currentPassword: body.currentPassword,
      newPassword: body.newPassword,
    });
    const payload = serializeUser(user);
    const token = await app.jwt.sign({
      sub: user.id,
      username: user.username,
      role: user.role,
    });
    return { ...payload, token };
  });

  app.get("/api/tenants", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "tenants.view");
    const items = await services.listTenants.execute();
    return {
      items: items.map((t) => ({
        ...t,
        createdAt: t.createdAt.toISOString(),
        updatedAt: t.updatedAt.toISOString(),
        latestRentEffectiveFrom: t.latestRentEffectiveFrom,
      })),
    };
  });

  app.post("/api/tenants", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "tenants.create");
    const body = createTenantBodySchema.parse(request.body);
    const tenant = await services.createTenant.execute(body);
    await services.recordAudit.execute({
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
      action: "create",
      entityType: "tenant",
      entityId: tenant.id,
      summary: `Creó inquilino ${tenant.fullName} (${tenant.apartment})`,
    });
    reply.code(201).send({
      ...tenant,
      createdAt: tenant.createdAt.toISOString(),
      updatedAt: tenant.updatedAt.toISOString(),
    });
  });

  app.patch("/api/tenants/:tenantId", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "tenants.update");
    const tenantId = parseUuidParam(
      (request.params as { tenantId: string }).tenantId,
    );
    const body = updateTenantBodySchema.parse(request.body);
    const tenant = await services.updateTenant.execute({
      id: tenantId,
      ...body,
      confirmRentStartAfterReceipts: body.confirmRentStartAfterReceipts,
    });
    await services.recordAudit.execute({
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
      action: "update",
      entityType: "tenant",
      entityId: tenant.id,
      summary: `Editó inquilino ${tenant.fullName} (${tenant.apartment})`,
    });
    return {
      ...tenant,
      createdAt: tenant.createdAt.toISOString(),
      updatedAt: tenant.updatedAt.toISOString(),
    };
  });

  app.post(
    "/api/tenants/:tenantId/adjust-rent",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.update");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const body = adjustTenantRentBodySchema.parse(request.body);
      const result = await services.adjustTenantRent.execute({
        tenantId,
        newRentAmount: body.newRentAmount,
        effectiveDate: body.effectiveDate,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.send({
        ...result.tenant,
        createdAt: result.tenant.createdAt.toISOString(),
        updatedAt: result.tenant.updatedAt.toISOString(),
        previousAmount: result.previousAmount,
        newAmount: result.newAmount,
        effectiveDate: result.effectiveDate,
        latestRentEffectiveFrom: result.latestRentEffectiveFrom,
      });
    },
  );

  app.post(
    "/api/tenants/:tenantId/deactivate",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.deactivate");
      if (!isPrivilegedAdmin(request.user.role)) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede dar de baja inquilinos",
        );
      }
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const body = deactivateTenantBodySchema.parse(request.body);
      const tenant = await services.deactivateTenant.execute({
        tenantId,
        inactiveFrom: body.inactiveFrom,
        adminPassword: body.adminPassword,
        markUnitAvailable: body.markUnitAvailable,
        availableNote: body.availableNote,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.send({
        ...tenant,
        createdAt: tenant.createdAt.toISOString(),
        updatedAt: tenant.updatedAt.toISOString(),
      });
    },
  );

  app.post(
    "/api/tenants/:tenantId/reactivate",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.deactivate");
      if (!isPrivilegedAdmin(request.user.role)) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede reactivar inquilinos",
        );
      }
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const body = reactivateTenantBodySchema.parse(request.body);
      const tenant = await services.reactivateTenant.execute({
        tenantId,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.send({
        ...tenant,
        createdAt: tenant.createdAt.toISOString(),
        updatedAt: tenant.updatedAt.toISOString(),
      });
    },
  );

  app.get(
    "/api/tenants/:tenantId/receipts/next-number",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "receipts.generate");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const query = request.query as { year?: string };
      const year = Number(query.year ?? new Date().getFullYear());
      return services.getNextReceiptNumber.execute({ tenantId, year });
    },
  );

  app.get(
    "/api/tenants/:tenantId/documents",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "tenants.view");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const query = request.query as { category?: string };
      const categoryRaw = query.category;
      const category =
        categoryRaw === "contrato" ||
        categoryRaw === "carta_trabajo" ||
        categoryRaw === "identificacion" ||
        categoryRaw === "garantia" ||
        categoryRaw === "otro"
          ? categoryRaw
          : undefined;
      const items = await services.listTenantDocuments.execute({
        tenantId,
        category,
      });
      return {
        items: items.map((doc) => ({
          id: doc.id,
          tenantId: doc.tenantId,
          category: doc.category,
          title: doc.title,
          notes: doc.notes,
          originalName: doc.originalName,
          mimeType: doc.mimeType,
          sizeBytes: doc.sizeBytes,
          createdByUserId: doc.createdByUserId,
          createdAt: doc.createdAt.toISOString(),
        })),
      };
    },
  );

  app.post(
    "/api/tenants/:tenantId/documents",
    {
      preHandler: auth,
      bodyLimit: 24 * 1024 * 1024,
    },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.update");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const body = createTenantDocumentBodySchema.parse(request.body);
      const doc = await services.createTenantDocument.execute({
        tenantId,
        category: body.category,
        title: body.title,
        notes: body.notes,
        filename: body.filename,
        contentBase64: body.contentBase64,
        mimeType: body.mimeType,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(201).send({
        id: doc.id,
        tenantId: doc.tenantId,
        category: doc.category,
        title: doc.title,
        notes: doc.notes,
        originalName: doc.originalName,
        mimeType: doc.mimeType,
        sizeBytes: doc.sizeBytes,
        createdByUserId: doc.createdByUserId,
        createdAt: doc.createdAt.toISOString(),
      });
    },
  );

  app.get(
    "/api/tenants/:tenantId/documents/:docId/content",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.view");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const docId = parseUuidParam((request.params as { docId: string }).docId);
      const file = await services.getTenantDocumentFile.execute(docId);
      if (!file || !file.buffer || file.doc.tenantId !== tenantId) {
        reply.code(404).send({
          error: "NOT_FOUND",
          message: "Documento no encontrado",
        });
        return;
      }
      reply
        .header(
          "Content-Disposition",
          `inline; filename*=UTF-8''${encodeURIComponent(file.doc.originalName)}`,
        )
        .type(file.doc.mimeType)
        .send(file.buffer);
    },
  );

  app.delete(
    "/api/tenants/:tenantId/documents/:docId",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "tenants.update");
      const tenantId = parseUuidParam(
        (request.params as { tenantId: string }).tenantId,
      );
      const docId = parseUuidParam((request.params as { docId: string }).docId);
      const meta = await services.getTenantDocumentFile.execute(docId);
      if (!meta || meta.doc.tenantId !== tenantId) {
        reply.code(404).send({
          error: "NOT_FOUND",
          message: "Documento no encontrado",
        });
        return;
      }
      await services.deleteTenantDocument.execute({
        docId,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.get("/api/receipts", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "receipts.view");
    const query = request.query as {
      tenantId?: string;
      periodYear?: string;
      periodMonth?: string;
      type?: string;
    };
    const items = await services.listReceipts.execute({
      tenantId: query.tenantId,
      periodYear: query.periodYear ? Number(query.periodYear) : undefined,
      periodMonth: query.periodMonth ? Number(query.periodMonth) : undefined,
      type:
        query.type === "alquiler" ||
        query.type === "mantenimiento" ||
        query.type === "servicios" ||
        query.type === "otro" ||
        query.type === "deposito"
          ? query.type
          : undefined,
    });
    return {
      items: items.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
      })),
    };
  });

  app.get("/api/receipts/periods", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "receipts.view");
    const items = await services.listReceiptPeriods.execute();
    return { items };
  });

  app.get("/api/receipts/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "receipts.view");
    const id = parseUuidParam((request.params as { id: string }).id);
    const receipt = await services.getReceipt.execute(id);
    return {
      ...receipt,
      details: receipt.details ?? null,
      createdAt: receipt.createdAt.toISOString(),
    };
  });

  app.post("/api/receipts", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(
      holder(request),
      "receipts.generate",
      "No tiene permiso para generar recibos",
    );
    const body = createReceiptBodySchema.parse(request.body);
    const receipt = await services.createReceipt.execute({
      ...body,
      details: body.details ?? null,
      createdByUserId: request.user.sub,
    });
    await services.recordAudit.execute({
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
      action: "create",
      entityType: "receipt",
      entityId: receipt.id,
      summary: `Creó recibo ${receipt.number}${receipt.isHistoric ? " (histórico)" : ""}`,
      metadata: {
        tenantId: receipt.tenantId,
        periodYear: receipt.periodYear,
        periodMonth: receipt.periodMonth,
        isHistoric: receipt.isHistoric,
      },
    });
    reply.code(201).send({
      ...receipt,
      createdAt: receipt.createdAt.toISOString(),
    });
  });

  app.patch("/api/receipts/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(
      holder(request),
      "receipts.generate",
      "No tiene permiso para editar recibos",
    );
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = updateReceiptBodySchema.parse(request.body);
    const receipt = await services.updateReceipt.execute({
      receiptId: id,
      type: body.type,
      issueDate: body.issueDate,
      periodYear: body.periodYear,
      periodMonth: body.periodMonth,
      amount: body.amount,
      status: body.status,
      details: body.details,
      adminPassword: body.adminPassword,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...receipt,
      createdAt: receipt.createdAt.toISOString(),
    };
  });

  app.post("/api/receipts/:id/void", { preHandler: auth }, async (request) => {
    assertHasPermission(
      holder(request),
      "receipts.generate",
      "No tiene permiso para anular recibos",
    );
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = voidReceiptBodySchema.parse(request.body);
    const receipt = await services.voidReceipt.execute({
      receiptId: id,
      reason: body.reason,
      adminPassword: body.adminPassword,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...receipt,
      createdAt: receipt.createdAt.toISOString(),
    };
  });

  app.get("/api/notifications", { preHandler: auth }, async (request) => {
    assertHasAnyPermission(
      holder(request),
      ["pages.notifications", "pages.receipts_history"],
      "No tiene permiso para ver notificaciones",
    );
    const query = request.query as {
      periodYear?: string;
      periodMonth?: string;
      kind?: string;
      status?: string;
    };
    const items = await services.listNotifications.execute({
      periodYear: query.periodYear ? Number(query.periodYear) : undefined,
      periodMonth: query.periodMonth ? Number(query.periodMonth) : undefined,
      kind:
        query.kind === "aumento" ||
        query.kind === "desalojo" ||
        query.kind === "mora" ||
        query.kind === "personalizada"
          ? query.kind
          : undefined,
      status:
        query.status === "emitida" ||
        query.status === "anulada" ||
        query.status === "cobrada" ||
        query.status === "desestimada"
          ? query.status
          : undefined,
    });
    return {
      items: items.map((n) => {
        let newRentAmount = n.newRentAmount;
        if (
          newRentAmount == null &&
          n.kind === "mora" &&
          n.currentRentAmount != null &&
          n.percent != null
        ) {
          const mora = Math.round(n.currentRentAmount * n.percent) / 100;
          newRentAmount = Math.round((n.currentRentAmount + mora) * 100) / 100;
        }
        return {
          ...n,
          newRentAmount,
          statusChangedAt: n.statusChangedAt?.toISOString() ?? null,
          createdAt: n.createdAt.toISOString(),
          updatedAt: n.updatedAt.toISOString(),
        };
      }),
    };
  });

  app.get("/api/notifications/:id", { preHandler: auth }, async (request) => {
    assertHasAnyPermission(
      holder(request),
      ["pages.notifications", "pages.receipts_history"],
      "No tiene permiso para ver notificaciones",
    );
    const id = parseUuidParam((request.params as { id: string }).id);
    const notification = await services.getNotification.execute(id);
    return {
      ...notification,
      statusChangedAt: notification.statusChangedAt?.toISOString() ?? null,
      createdAt: notification.createdAt.toISOString(),
      updatedAt: notification.updatedAt.toISOString(),
    };
  });

  app.get(
    "/api/settings/mora-percent",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "receipts.view");
      const moraPercent = await services.getMoraPercent.execute();
      return { moraPercent };
    },
  );

  app.put(
    "/api/settings/mora-percent",
    { preHandler: auth },
    async (request) => {
      if (
        request.user.role !== "admin" &&
        request.user.role !== "super_admin"
      ) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede cambiar el % de mora",
        );
      }
      assertHasPermission(
        holder(request),
        "receipts.generate",
        "No tiene permiso para cambiar el % de mora",
      );
      const body = updateMoraPercentBodySchema.parse(request.body);
      const moraPercent = await services.updateMoraPercent.execute({
        moraPercent: body.moraPercent,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      return { moraPercent };
    },
  );

  app.get("/api/settings/mail", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "pages.config");
    return services.getMailSettings.execute();
  });

  app.put("/api/settings/mail", { preHandler: auth }, async (request) => {
    if (request.user.role !== "admin" && request.user.role !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin puede configurar el correo",
      );
    }
    assertHasPermission(holder(request), "pages.config");
    const body = updateMailSettingsBodySchema.parse(request.body);
    return services.updateMailSettings.execute({
      adminEmail: body.adminEmail,
      gmailAppPassword: body.gmailAppPassword,
      emailRemindersEnabled: body.emailRemindersEnabled,
      adminPassword: body.adminPassword,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
  });

  app.post("/api/settings/mail/run", { preHandler: auth }, async (request) => {
    if (request.user.role !== "admin" && request.user.role !== "super_admin") {
      throw new ForbiddenError(
        "Solo admin o superadmin puede disparar el envío",
      );
    }
    assertHasPermission(holder(request), "pages.config");
    const result = await services.runPaymentEmailJobs.execute();
    return result;
  });

  app.patch(
    "/api/notifications/:id/mora-status",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(
        holder(request),
        "receipts.generate",
        "No tiene permiso para cambiar estatus de mora",
      );
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = updateMoraStatusBodySchema.parse(request.body);
      const notification = await services.updateMoraStatus.execute({
        notificationId: id,
        status: body.status,
        adminPassword: body.adminPassword,
        reason: body.reason,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      return {
        ...notification,
        statusChangedAt: notification.statusChangedAt?.toISOString() ?? null,
        createdAt: notification.createdAt.toISOString(),
        updatedAt: notification.updatedAt.toISOString(),
      };
    },
  );

  app.post(
    "/api/notifications",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(
        holder(request),
        "receipts.generate",
        "No tiene permiso para guardar notificaciones",
      );
      const body = createNotificationBodySchema.parse(request.body);
      const notification = await services.createNotification.execute({
        ...body,
        createdByUserId: request.user.sub,
      });
      await services.recordAudit.execute({
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
        action: "create",
        entityType: "notification",
        entityId: notification.id,
        summary: `Guardó notificación ${notification.number}`,
        metadata: {
          tenantId: notification.tenantId,
          kind: notification.kind,
        },
      });
      reply.code(201).send({
        ...notification,
        statusChangedAt: notification.statusChangedAt?.toISOString() ?? null,
        createdAt: notification.createdAt.toISOString(),
        updatedAt: notification.updatedAt.toISOString(),
      });
    },
  );

  app.patch("/api/notifications/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(
      holder(request),
      "receipts.generate",
      "No tiene permiso para editar notificaciones",
    );
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = updateNotificationBodySchema.parse(request.body);
    const notification = await services.updateNotification.execute({
      notificationId: id,
      kind: body.kind,
      issueDate: body.issueDate,
      periodYear: body.periodYear,
      periodMonth: body.periodMonth,
      currentRentAmount: body.currentRentAmount,
      newRentAmount: body.newRentAmount,
      percent: body.percent,
      effectiveDate: body.effectiveDate,
      contractDate: body.contractDate,
      letterCity: body.letterCity,
      subject: body.subject,
      bodyText: body.bodyText,
      chargeAmount: body.chargeAmount,
      status: body.status,
      reason: body.reason,
      adminPassword: body.adminPassword,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...notification,
      createdAt: notification.createdAt.toISOString(),
      updatedAt: notification.updatedAt.toISOString(),
    };
  });

  /**
   * Build a Letter PDF from frozen receipt HTML (browser/Vite preview path).
   * Electron uses printToPDF locally and does not call this route.
   */
  app.post(
    "/api/print/pdf",
    {
      preHandler: auth,
      bodyLimit: 12 * 1024 * 1024,
    },
    async (request, reply) => {
      assertHasPermission(
        holder(request),
        "receipts.view",
        "No tiene permiso para vista previa de recibos",
      );
      const body = z
        .object({
          html: z.string().min(1).max(12_000_000),
        })
        .parse(request.body);
      try {
        const { renderHtmlToPdf } =
          await import("../application/print/RenderHtmlToPdf.js");
        const pdf = await renderHtmlToPdf(body.html);
        return reply
          .header("Content-Type", "application/pdf")
          .header(
            "Content-Disposition",
            'inline; filename="recibo-habitare.pdf"',
          )
          .send(pdf);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "No se pudo generar el PDF";
        reply.code(503).send({
          error: "PDF_RENDER_UNAVAILABLE",
          message: `Vista previa PDF no disponible: ${message}`,
        });
      }
    },
  );

  app.get("/api/users", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "users.manage");
    const items = await services.listUsers.execute(
      request.user.role,
      request.permissions,
    );
    return { items: items.map(serializeUser) };
  });

  app.post("/api/users", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "users.manage");
    const body = createUserBodySchema.parse(request.body);
    const user = await services.createUser.execute({
      ...body,
      permissions: body.permissions as PermissionKey[] | undefined,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
      actorPermissions: request.permissions,
    });
    reply.code(201).send(serializeUser(user));
  });

  app.put(
    "/api/users/:userId/permissions",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "users.manage");
      const userId = parseUuidParam(
        (request.params as { userId: string }).userId,
      );
      const body = setUserPermissionsBodySchema.parse(request.body);
      const user = await services.setUserPermissions.execute({
        userId,
        permissions: body.permissions,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
        actorPermissions: request.permissions,
      });
      return serializeUser(user);
    },
  );

  app.get("/api/work-groups", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "groups.manage");
    const items = await services.listWorkGroups.execute(
      request.user.role,
      request.permissions,
    );
    return {
      items: items.map((g) => ({
        ...g,
        createdAt: g.createdAt.toISOString(),
        updatedAt: g.updatedAt.toISOString(),
      })),
    };
  });

  app.post("/api/work-groups", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "groups.manage");
    const body = createWorkGroupBodySchema.parse(request.body);
    const group = await services.createWorkGroup.execute({
      ...body,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
      actorPermissions: request.permissions,
    });
    reply.code(201).send({
      ...group,
      createdAt: group.createdAt.toISOString(),
      updatedAt: group.updatedAt.toISOString(),
    });
  });

  app.post(
    "/api/work-groups/:groupId/members",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "groups.manage");
      const groupId = parseUuidParam(
        (request.params as { groupId: string }).groupId,
      );
      const body = assignUserToGroupBodySchema.parse(request.body);
      const membership = await services.assignUserToGroup.execute({
        groupId,
        userId: body.userId,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
        actorPermissions: request.permissions,
      });
      reply.code(201).send({
        ...membership,
        assignedAt: membership.assignedAt.toISOString(),
      });
    },
  );

  app.get("/api/ganancias", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "pages.ganancias");
    const q = request.query as {
      year?: string;
      month?: string;
    };
    const year = Number(q.year);
    if (!Number.isFinite(year) || year < 2000 || year > 2100) {
      throw new DomainError("INVALID_YEAR", "Año inválido");
    }
    const monthRaw = q.month;
    const month =
      monthRaw == null || monthRaw === "" || monthRaw === "all"
        ? null
        : Number(monthRaw);
    if (month != null && (!Number.isFinite(month) || month < 1 || month > 12)) {
      throw new DomainError("INVALID_MONTH", "Mes inválido");
    }
    return services.getGanancias.execute(
      request.user.role,
      request.permissions,
      { year, month },
    );
  });

  app.get("/api/audit-logs", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "audit.view");
    const query = request.query as {
      limit?: string;
      entityType?: string;
    };
    const items = await services.listAuditLogs.execute(
      request.user.role,
      {
        limit: query.limit ? Number(query.limit) : 100,
        entityType: query.entityType as
          | "user"
          | "work_group"
          | "tenant"
          | "receipt"
          | "unit"
          | "maintenance"
          | "legal_expense"
          | "employee"
          | "employee_vacation"
          | "settings"
          | "notification"
          | "tenant_document"
          | undefined,
      },
      request.permissions,
    );
    return {
      items: items.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
      })),
    };
  });

  app.get("/api/employees", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "users.manage");
    const query = request.query as { activeOnly?: string };
    const items = await services.listEmployees.execute(
      request.user.role,
      request.permissions,
      {
        activeOnly: query.activeOnly === "1" || query.activeOnly === "true",
      },
    );
    return {
      items: items.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
    };
  });

  app.post("/api/employees", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "users.manage");
    const body = createEmployeeBodySchema.parse(request.body);
    const employee = await services.createEmployee.execute({
      ...body,
      actorRole: request.user.role,
      actorPermissions: request.permissions,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    reply.code(201).send({
      ...employee,
      createdAt: employee.createdAt.toISOString(),
      updatedAt: employee.updatedAt.toISOString(),
    });
  });

  app.patch("/api/employees/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "users.manage");
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = updateEmployeeBodySchema.parse(request.body);
    const employee = await services.updateEmployee.execute({
      id,
      ...body,
      actorRole: request.user.role,
      actorPermissions: request.permissions,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...employee,
      createdAt: employee.createdAt.toISOString(),
      updatedAt: employee.updatedAt.toISOString(),
    };
  });

  app.delete(
    "/api/employees/:id",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "users.manage");
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = deleteEmployeeBodySchema.parse(request.body ?? {});
      await services.deleteEmployee.execute({
        id,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.get("/api/employee-vacations", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "users.manage");
    const query = request.query as { employeeId?: string; year?: string };
    const items = await services.listEmployeeVacations.execute(
      request.user.role,
      request.permissions,
      {
        employeeId: query.employeeId,
        year: query.year ? Number(query.year) : undefined,
      },
    );
    return {
      items: items.map((v) => ({
        ...v,
        createdAt: v.createdAt.toISOString(),
        updatedAt: v.updatedAt.toISOString(),
      })),
    };
  });

  app.post(
    "/api/employee-vacations",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "users.manage");
      const body = createEmployeeVacationBodySchema.parse(request.body);
      const vacation = await services.createEmployeeVacation.execute({
        ...body,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(201).send({
        ...vacation,
        createdAt: vacation.createdAt.toISOString(),
        updatedAt: vacation.updatedAt.toISOString(),
      });
    },
  );

  app.patch(
    "/api/employee-vacations/:id",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "users.manage");
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = updateEmployeeVacationBodySchema.parse(request.body);
      const vacation = await services.updateEmployeeVacation.execute({
        id,
        ...body,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      return {
        ...vacation,
        createdAt: vacation.createdAt.toISOString(),
        updatedAt: vacation.updatedAt.toISOString(),
      };
    },
  );

  app.delete(
    "/api/employee-vacations/:id",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "users.manage");
      const id = parseUuidParam((request.params as { id: string }).id);
      await services.deleteEmployeeVacation.execute({
        id,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.get("/api/legal-expenses", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "maintenance.view");
    const query = request.query as {
      tenantId?: string;
      status?: string;
      kind?: string;
      year?: string;
      month?: string;
    };
    const items = await services.listLegalExpenses.execute(
      request.user.role,
      {
        tenantId: query.tenantId,
        status: query.status as
          "abierto" | "en_proceso" | "pagado" | "cerrado" | undefined,
        kind: query.kind as
          "abogado" | "notario" | "demanda" | "alguacil" | "otro" | undefined,
        year: query.year ? Number(query.year) : undefined,
        month: query.month ? Number(query.month) : undefined,
      },
      request.permissions,
    );
    return {
      items: items.map((e) => ({
        ...e,
        createdAt: e.createdAt.toISOString(),
        updatedAt: e.updatedAt.toISOString(),
      })),
    };
  });

  app.post(
    "/api/legal-expenses",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "maintenance.create");
      const body = createLegalExpenseBodySchema.parse(request.body);
      const expense = await services.createLegalExpense.execute({
        ...body,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(201).send({
        ...expense,
        createdAt: expense.createdAt.toISOString(),
        updatedAt: expense.updatedAt.toISOString(),
      });
    },
  );

  app.patch(
    "/api/legal-expenses/:id",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "maintenance.create");
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = updateLegalExpenseBodySchema.parse(request.body);
      const expense = await services.updateLegalExpense.execute({
        id,
        ...body,
        actorRole: request.user.role,
        actorPermissions: request.permissions,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      return {
        ...expense,
        createdAt: expense.createdAt.toISOString(),
        updatedAt: expense.updatedAt.toISOString(),
      };
    },
  );

  app.delete(
    "/api/legal-expenses/:id",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "maintenance.delete");
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = deleteLegalExpenseBodySchema.parse(request.body ?? {});
      await services.deleteLegalExpense.execute({
        id,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.get("/api/maintenance", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "maintenance.view");
    const query = request.query as {
      scope?: string;
      periodYear?: string;
      periodMonth?: string;
      periodWeek?: string;
      periodKind?: string;
      tenantId?: string;
    };
    const items = await services.listMaintenanceReports.execute(
      request.user.role,
      {
        scope: query.scope as
          "apartment" | "area" | "tenant" | "infrastructure" | undefined,
        periodKind: query.periodKind as "week" | "month" | "year" | undefined,
        periodYear: query.periodYear ? Number(query.periodYear) : undefined,
        periodMonth: query.periodMonth ? Number(query.periodMonth) : undefined,
        periodWeek: query.periodWeek ? Number(query.periodWeek) : undefined,
        tenantId: query.tenantId,
      },
      request.permissions,
    );
    return {
      items: items.map((r) => ({
        ...r,
        createdAt: r.createdAt.toISOString(),
        updatedAt: r.updatedAt.toISOString(),
      })),
    };
  });

  app.post("/api/maintenance", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "maintenance.create");
    const body = createMaintenanceBodySchema.parse(request.body);
    const report = await services.createMaintenanceReport.execute({
      ...body,
      actorRole: request.user.role,
      actorPermissions: request.permissions,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    reply.code(201).send({
      ...report,
      createdByUsername: request.user.username,
      createdAt: report.createdAt.toISOString(),
      updatedAt: report.updatedAt.toISOString(),
    });
  });

  app.patch("/api/maintenance/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "maintenance.create");
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = updateMaintenanceBodySchema.parse(request.body);
    const report = await services.updateMaintenanceReport.execute({
      id,
      ...body,
      actorRole: request.user.role,
      actorPermissions: request.permissions,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...report,
      createdAt: report.createdAt.toISOString(),
      updatedAt: report.updatedAt.toISOString(),
    };
  });

  app.get(
    "/api/maintenance/:id/history",
    { preHandler: auth },
    async (request) => {
      assertHasPermission(holder(request), "maintenance.view");
      const id = parseUuidParam((request.params as { id: string }).id);
      const items = await services.listMaintenanceIssueHistory.execute(
        request.user.role,
        id,
        request.permissions,
      );
      return {
        items: items.map((e) => ({
          ...e,
          createdAt: e.createdAt.toISOString(),
        })),
      };
    },
  );

  app.delete(
    "/api/maintenance/:id",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(holder(request), "maintenance.delete");
      const id = parseUuidParam((request.params as { id: string }).id);
      await services.deleteMaintenanceReport.execute({
        id,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.get("/api/units", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "units.view");
    const items = await services.listUnits.execute(
      request.user.role,
      request.permissions,
    );
    return {
      items: items.map((u) => ({
        ...u,
        createdAt: u.createdAt.toISOString(),
        updatedAt: u.updatedAt.toISOString(),
      })),
    };
  });

  app.post("/api/units", { preHandler: auth }, async (request, reply) => {
    assertHasPermission(holder(request), "units.create");
    const body = createUnitBodySchema.parse(request.body);
    const unit = await services.createUnit.execute({
      ...body,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    reply.code(201).send({
      ...unit,
      createdAt: unit.createdAt.toISOString(),
      updatedAt: unit.updatedAt.toISOString(),
    });
  });

  app.patch("/api/units/:id", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "units.update");
    const id = parseUuidParam((request.params as { id: string }).id);
    const body = updateUnitBodySchema.parse(request.body);
    const unit = await services.updateUnit.execute({
      id,
      ...body,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
    return {
      ...unit,
      createdAt: unit.createdAt.toISOString(),
      updatedAt: unit.updatedAt.toISOString(),
    };
  });

  app.post(
    "/api/units/:id/delete",
    { preHandler: auth },
    async (request, reply) => {
      assertHasPermission(
        holder(request),
        "units.update",
        "No tiene permiso para borrar unidades",
      );
      const id = parseUuidParam((request.params as { id: string }).id);
      const body = deleteUnitBodySchema.parse(request.body);
      await services.deleteUnit.execute({
        id,
        adminPassword: body.adminPassword,
        actorRole: request.user.role,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
      });
      reply.code(204).send();
    },
  );

  app.post("/api/import/tenants", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "tenants.create");
    assertHasPermission(holder(request), "tenants.update");
    const body = importTenantsBodySchema.parse(request.body);
    return services.importTenants.execute({
      filename: body.filename,
      contentBase64: body.contentBase64,
      defaultPaymentDay: body.defaultPaymentDay,
      actorRole: request.user.role,
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
  });

  app.post("/api/backup", { preHandler: auth }, async (request) => {
    assertHasPermission(holder(request), "config.manage");
    if (!isPrivilegedAdmin(request.user.role)) {
      throw new ForbiddenError("Solo admin o superadmin puede exportar backup");
    }
    return services.exportDatabaseBackup.execute({
      actorUserId: request.user.sub,
      actorUsername: request.user.username,
    });
  });

  // Client allows up to 32MB JSON; base64 + envelope needs headroom over Fastify's 1MB default.
  app.post(
    "/api/backup/restore",
    {
      preHandler: auth,
      bodyLimit: 96 * 1024 * 1024,
    },
    async (request) => {
      assertHasPermission(holder(request), "config.manage");
      if (!isPrivilegedAdmin(request.user.role)) {
        throw new ForbiddenError(
          "Solo admin o superadmin puede restaurar backup",
        );
      }
      const body = restoreBackupBodySchema.parse(request.body);
      const restored = await services.restoreDatabaseBackup.execute({
        filename: body.filename,
        contentBase64: body.contentBase64,
        actorUserId: request.user.sub,
        actorUsername: request.user.username,
        actorRole: request.user.role,
        restoreExpedienteFiles: (files) => {
          const dir = process.env.HABITARE_EXPEDIENTE_DIR?.trim();
          if (!dir) return;
          if (fs.existsSync(dir)) {
            fs.rmSync(dir, { recursive: true, force: true });
          }
          fs.mkdirSync(dir, { recursive: true });
          const store = services.expedienteFileStore;
          if (!store) return;
          for (const file of files) {
            const data = Buffer.from(file.contentBase64, "base64");
            const ok = store.writeAtRelativePath(file.relativePath, data);
            if (!ok) {
              throw new ValidationError(
                `No se pudo restaurar el archivo del expediente «${file.relativePath}» (ruta inválida o supera 15 MB)`,
              );
            }
          }
        },
      });
      // User IDs change on restore — remint JWT so the client session stays valid.
      const sessionUser = await services.getCurrentUser.execute(
        restored.sessionUserId,
      );
      const token = await app.jwt.sign({
        sub: sessionUser.id,
        username: sessionUser.username,
        role: sessionUser.role,
      });
      return {
        ok: restored.ok,
        format: restored.format,
        exportedAt: restored.exportedAt,
        counts: restored.counts,
        token,
        user: serializeUser(sessionUser),
      };
    },
  );

  return app;
}
