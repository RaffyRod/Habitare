import { sql } from "drizzle-orm";
import {
  boolean,
  date,
  index,
  integer,
  jsonb,
  numeric,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";

export const userRoleEnum = pgEnum("user_role", [
  "super_admin",
  "admin",
  "subadmin",
  "operator",
]);
export const receiptTypeEnum = pgEnum("receipt_type", [
  "alquiler",
  "mantenimiento",
  "servicios",
  "otro",
  "deposito",
]);
export const paymentStatusEnum = pgEnum("payment_status", [
  "pagado",
  "parcial",
  "pendiente",
  "anulado",
]);
export const notificationKindEnum = pgEnum("notification_kind", [
  "aumento",
  "desalojo",
  "mora",
  "personalizada",
]);
export const notificationStatusEnum = pgEnum("notification_status", [
  "emitida",
  "anulada",
  "cobrada",
  "desestimada",
]);
export const auditActionEnum = pgEnum("audit_action", [
  "create",
  "update",
  "delete",
  "deactivate",
  "reactivate",
  "assign",
  "login",
  "void",
]);
export const auditEntityTypeEnum = pgEnum("audit_entity_type", [
  "user",
  "work_group",
  "tenant",
  "receipt",
  "unit",
  "maintenance",
  "legal_expense",
  "employee",
  "employee_vacation",
  "settings",
  "notification",
  "tenant_document",
]);

export const rentRecurrenceEnum = pgEnum("rent_recurrence", [
  "monthly",
  "annual",
]);

export const payFrequencyEnum = pgEnum("pay_frequency", [
  "monthly",
  "biweekly",
  "weekly",
]);

export const workScheduleEnum = pgEnum("work_schedule", [
  "mon_fri",
  "mon_sat",
  "all_week",
]);

export const legalExpenseKindEnum = pgEnum("legal_expense_kind", [
  "abogado",
  "notario",
  "demanda",
  "alguacil",
  "otro",
]);
export const legalExpenseStatusEnum = pgEnum("legal_expense_status", [
  "abierto",
  "en_proceso",
  "pagado",
  "cerrado",
]);

export const users = pgTable("users", {
  id: uuid("id").defaultRandom().primaryKey(),
  username: varchar("username", { length: 64 }).notNull().unique(),
  displayName: varchar("display_name", { length: 160 }).notNull(),
  email: varchar("email", { length: 255 }),
  role: userRoleEnum("role").notNull().default("subadmin"),
  passwordHash: text("password_hash").notNull(),
  isActive: boolean("is_active").notNull().default(true),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const userPermissions = pgTable(
  "user_permissions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    permission: varchar("permission", { length: 64 }).notNull(),
    grantedByUserId: uuid("granted_by_user_id").references(() => users.id),
    grantedAt: timestamp("granted_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("user_permissions_user_perm_uidx").on(
      table.userId,
      table.permission,
    ),
  ],
);

export const workGroups = pgTable(
  "work_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: varchar("name", { length: 120 }).notNull(),
    slug: varchar("slug", { length: 64 }).notNull(),
    description: text("description"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("work_groups_slug_uidx").on(table.slug)],
);

export const userWorkGroups = pgTable(
  "user_work_groups",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    groupId: uuid("group_id")
      .notNull()
      .references(() => workGroups.id),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id),
    assignedByUserId: uuid("assigned_by_user_id").references(() => users.id),
    assignedAt: timestamp("assigned_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("user_work_groups_group_user_uidx").on(
      table.groupId,
      table.userId,
    ),
  ],
);

export const auditLogs = pgTable("audit_logs", {
  id: uuid("id").defaultRandom().primaryKey(),
  actorUserId: uuid("actor_user_id").references(() => users.id),
  actorUsername: varchar("actor_username", { length: 64 }),
  action: auditActionEnum("action").notNull(),
  entityType: auditEntityTypeEnum("entity_type").notNull(),
  entityId: uuid("entity_id"),
  summary: varchar("summary", { length: 400 }).notNull(),
  metadata: jsonb("metadata").$type<Record<string, unknown> | null>(),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const maintenanceScopeEnum = pgEnum("maintenance_scope", [
  "apartment",
  "area",
  "tenant",
  "infrastructure",
]);
export const maintenancePeriodKindEnum = pgEnum("maintenance_period_kind", [
  "week",
  "month",
  "year",
]);
export const maintenanceStatusEnum = pgEnum("maintenance_status", [
  "todo",
  "in_progress",
  "done",
  "archived",
]);

export const maintenanceReports = pgTable("maintenance_reports", {
  id: uuid("id").defaultRandom().primaryKey(),
  title: varchar("title", { length: 200 }).notNull(),
  description: text("description"),
  cost: numeric("cost", { precision: 12, scale: 2 }).notNull().default("0"),
  scope: maintenanceScopeEnum("scope").notNull(),
  section: varchar("section", { length: 8 }),
  apartment: varchar("apartment", { length: 16 }),
  areaName: varchar("area_name", { length: 120 }),
  tenantId: uuid("tenant_id").references(() => tenants.id),
  periodKind: maintenancePeriodKindEnum("period_kind").notNull(),
  periodYear: integer("period_year").notNull(),
  periodMonth: integer("period_month"),
  periodWeek: integer("period_week"),
  performedOn: date("performed_on").notNull(),
  status: maintenanceStatusEnum("status").notNull().default("todo"),
  category: varchar("category", { length: 40 }).notNull().default("general"),
  boardOrder: integer("board_order").notNull().default(0),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const maintenanceIssueEvents = pgTable("maintenance_issue_events", {
  id: uuid("id").defaultRandom().primaryKey(),
  maintenanceId: uuid("maintenance_id")
    .notNull()
    .references(() => maintenanceReports.id, { onDelete: "cascade" }),
  eventType: varchar("event_type", { length: 40 }).notNull(),
  summary: varchar("summary", { length: 400 }).notNull(),
  fromValue: varchar("from_value", { length: 120 }),
  toValue: varchar("to_value", { length: 120 }),
  actorUserId: uuid("actor_user_id").references(() => users.id),
  actorUsername: varchar("actor_username", { length: 64 }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const appSettings = pgTable("app_settings", {
  id: integer("id").primaryKey().default(1),
  residentialName: varchar("residential_name", { length: 200 })
    .notNull()
    .default("Moreta Reyes Residencial"),
  loginSubtitle: varchar("login_subtitle", { length: 240 })
    .notNull()
    .default("Administración · Moreta Reyes Residencial"),
  sidebarLabel: varchar("sidebar_label", { length: 80 })
    .notNull()
    .default("Moreta Reyes"),
  adminEmail: varchar("admin_email", { length: 255 }),
  /** Gmail app password for SMTP (local install; never returned in full). */
  gmailAppPassword: text("gmail_app_password"),
  emailRemindersEnabled: boolean("email_reminders_enabled")
    .notNull()
    .default(true),
  landlordName: varchar("landlord_name", { length: 160 }),
  landlordId: varchar("landlord_id", { length: 64 }),
  landlordPhone: varchar("landlord_phone", { length: 40 }),
  defaultCity: varchar("default_city", { length: 120 }),
  residentialAddress: text("residential_address"),
  receiptsRootPath: text("receipts_root_path")
    .notNull()
    .default("Mis Documentos\\Habitare"),
  remindersEnabled: boolean("reminders_enabled").notNull().default(true),
  moraPercent: numeric("mora_percent", { precision: 6, scale: 2 })
    .notNull()
    .default("5"),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const units = pgTable(
  "units",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    section: varchar("section", { length: 8 }).notNull(),
    apartment: varchar("apartment", { length: 16 }).notNull(),
    notes: text("notes"),
    isActive: boolean("is_active").notNull().default(true),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("units_section_apartment_uidx").on(
      table.section,
      table.apartment,
    ),
  ],
);

export const tenants = pgTable("tenants", {
  id: uuid("id").defaultRandom().primaryKey(),
  section: varchar("section", { length: 8 }).notNull(),
  apartment: varchar("apartment", { length: 16 }).notNull(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  email: varchar("email", { length: 255 }),
  rentAmount: numeric("rent_amount", { precision: 12, scale: 2 })
    .notNull()
    .default("0"),
  paymentDay: integer("payment_day").notNull().default(5),
  rentRecurrence: rentRecurrenceEnum("rent_recurrence")
    .notNull()
    .default("monthly"),
  billingMonth: integer("billing_month"),
  rentStartsOn: date("rent_starts_on"),
  contractExpiresOn: date("contract_expires_on"),
  isActive: boolean("is_active").notNull().default(true),
  inactiveFrom: date("inactive_from"),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Idempotent outbound mail log (reminder / mora), one per tenant+kind+period. */
export const emailDispatches = pgTable(
  "email_dispatches",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    kind: varchar("kind", { length: 32 }).notNull(),
    periodYear: integer("period_year").notNull(),
    periodMonth: integer("period_month").notNull(),
    toEmail: varchar("to_email", { length: 255 }).notNull(),
    subject: varchar("subject", { length: 240 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("sent"),
    errorMessage: text("error_message"),
    sentAt: timestamp("sent_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    uniqueIndex("email_dispatches_tenant_kind_period_sent_uidx")
      .on(table.tenantId, table.kind, table.periodYear, table.periodMonth)
      .where(sql`${table.status} = 'sent'`),
  ],
);

/** Versioned rent amounts: past cobros keep prior rates after an adjustment. */
export const tenantRentRates = pgTable(
  "tenant_rent_rates",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    effectiveFrom: date("effective_from").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    createdByUserId: uuid("created_by_user_id"),
  },
  (table) => [
    uniqueIndex("tenant_rent_rates_tenant_effective_uidx").on(
      table.tenantId,
      table.effectiveFrom,
    ),
    index("tenant_rent_rates_tenant_idx").on(table.tenantId),
  ],
);

export const receipts = pgTable(
  "receipts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    number: varchar("number", { length: 48 }).notNull(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    type: receiptTypeEnum("type").notNull().default("alquiler"),
    issueDate: date("issue_date").notNull(),
    periodYear: integer("period_year").notNull(),
    periodMonth: integer("period_month").notNull(),
    amount: numeric("amount", { precision: 12, scale: 2 }).notNull(),
    status: paymentStatusEnum("status").notNull().default("pagado"),
    filePath: text("file_path"),
    isHistoric: boolean("is_historic").notNull().default(false),
    details: jsonb("details").$type<Record<string, unknown> | null>(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [uniqueIndex("receipts_number_uidx").on(table.number)],
);

export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    number: varchar("number", { length: 48 }).notNull(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id),
    kind: notificationKindEnum("kind").notNull(),
    issueDate: date("issue_date").notNull(),
    periodYear: integer("period_year").notNull(),
    periodMonth: integer("period_month").notNull(),
    currentRentAmount: numeric("current_rent_amount", {
      precision: 12,
      scale: 2,
    }),
    newRentAmount: numeric("new_rent_amount", { precision: 12, scale: 2 }),
    percent: numeric("percent", { precision: 6, scale: 2 }),
    effectiveDate: date("effective_date").notNull(),
    contractDate: date("contract_date"),
    letterCity: varchar("letter_city", { length: 120 }),
    subject: varchar("subject", { length: 240 }),
    bodyText: text("body_text"),
    chargeAmount: numeric("charge_amount", { precision: 12, scale: 2 }),
    status: notificationStatusEnum("status").notNull().default("emitida"),
    filePath: text("file_path"),
    statusChangedByUserId: uuid("status_changed_by_user_id").references(
      () => users.id,
    ),
    statusChangedByUsername: varchar("status_changed_by_username", {
      length: 64,
    }),
    statusChangedAt: timestamp("status_changed_at", { withTimezone: true }),
    /** Motivo al desestimar mora (y futuros cambios de estatus con razón). */
    statusReason: text("status_reason"),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
    updatedAt: timestamp("updated_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("notifications_number_uidx").on(table.number),
    uniqueIndex("notifications_tenant_kind_period_active_uidx")
      .on(table.tenantId, table.kind, table.periodYear, table.periodMonth)
      .where(
        sql`${table.status} <> 'anulada' AND ${table.kind} IN ('aumento', 'desalojo', 'mora')`,
      ),
  ],
);

export const legalExpenses = pgTable("legal_expenses", {
  id: uuid("id").defaultRandom().primaryKey(),
  tenantId: uuid("tenant_id")
    .notNull()
    .references(() => tenants.id),
  kind: legalExpenseKindEnum("kind").notNull(),
  detail: varchar("detail", { length: 240 }).notNull(),
  notes: text("notes"),
  amount: numeric("amount", { precision: 12, scale: 2 }).notNull().default("0"),
  expenseDate: date("expense_date").notNull(),
  status: legalExpenseStatusEnum("status").notNull().default("abierto"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const employees = pgTable("employees", {
  id: uuid("id").defaultRandom().primaryKey(),
  fullName: varchar("full_name", { length: 200 }).notNull(),
  roleTitle: varchar("role_title", { length: 120 }).notNull(),
  salaryAmount: numeric("salary_amount", { precision: 12, scale: 2 }).notNull(),
  payFrequency: payFrequencyEnum("pay_frequency").notNull().default("monthly"),
  workSchedule: workScheduleEnum("work_schedule").notNull().default("mon_fri"),
  isActive: boolean("is_active").notNull().default(true),
  hiredOn: date("hired_on").notNull(),
  leftOn: date("left_on"),
  notes: text("notes"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

export const employeeVacations = pgTable("employee_vacations", {
  id: uuid("id").defaultRandom().primaryKey(),
  employeeId: uuid("employee_id")
    .notNull()
    .references(() => employees.id, { onDelete: "cascade" }),
  startDate: date("start_date").notNull(),
  endDate: date("end_date").notNull(),
  notes: text("notes"),
  createdByUserId: uuid("created_by_user_id").references(() => users.id),
  createdAt: timestamp("created_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow(),
});

/** Aggregated earnings snapshot. period_month 0 = full year. */
export const gananciasPeriods = pgTable(
  "ganancias_periods",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    periodYear: integer("period_year").notNull(),
    periodMonth: integer("period_month").notNull(),
    income: numeric("income", { precision: 12, scale: 2 }).notNull(),
    maintApts: numeric("maint_apts", { precision: 12, scale: 2 }).notNull(),
    maintAreas: numeric("maint_areas", { precision: 12, scale: 2 }).notNull(),
    legal: numeric("legal", { precision: 12, scale: 2 }).notNull(),
    salaries: numeric("salaries", { precision: 12, scale: 2 })
      .notNull()
      .default("0"),
    egresos: numeric("egresos", { precision: 12, scale: 2 }).notNull(),
    gain: numeric("gain", { precision: 12, scale: 2 }).notNull(),
    faltante: numeric("faltante", { precision: 12, scale: 2 }).notNull(),
    computedAt: timestamp("computed_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("ganancias_periods_ym_uidx").on(
      table.periodYear,
      table.periodMonth,
    ),
  ],
);

export const gananciasPeriodApts = pgTable(
  "ganancias_period_apts",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    periodId: uuid("period_id")
      .notNull()
      .references(() => gananciasPeriods.id, { onDelete: "cascade" }),
    section: varchar("section", { length: 8 }).notNull(),
    apartment: varchar("apartment", { length: 16 }).notNull(),
    tenantName: varchar("tenant_name", { length: 200 }).notNull(),
    income: numeric("income", { precision: 12, scale: 2 }).notNull(),
    maint: numeric("maint", { precision: 12, scale: 2 }).notNull(),
    legal: numeric("legal", { precision: 12, scale: 2 }).notNull(),
    egresos: numeric("egresos", { precision: 12, scale: 2 }).notNull(),
    gain: numeric("gain", { precision: 12, scale: 2 }).notNull(),
    faltante: numeric("faltante", { precision: 12, scale: 2 }).notNull(),
  },
  (table) => [
    uniqueIndex("ganancias_period_apts_uidx").on(
      table.periodId,
      table.section,
      table.apartment,
    ),
  ],
);

export const tenantDocumentCategoryEnum = pgEnum("tenant_document_category", [
  "contrato",
  "carta_trabajo",
  "identificacion",
  "garantia",
  "otro",
]);

/** Print authenticity tokens for QR verification on receipts / notifications. */
export const documentVerifications = pgTable(
  "document_verifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    token: varchar("token", { length: 16 }).notNull(),
    docKind: varchar("doc_kind", { length: 32 }).notNull(),
    docNumber: varchar("doc_number", { length: 80 }).notNull(),
    entityId: uuid("entity_id"),
    companyName: varchar("company_name", { length: 200 }).notNull(),
    periodLabel: varchar("period_label", { length: 120 }),
    apartment: varchar("apartment", { length: 32 }),
    amountFormatted: varchar("amount_formatted", { length: 64 }),
    payStatus: varchar("pay_status", { length: 64 }),
    generatedAt: timestamp("generated_at", { withTimezone: true }).notNull(),
    printedAt: timestamp("printed_at", { withTimezone: true }).notNull(),
    printedByUserId: uuid("printed_by_user_id").references(() => users.id),
    printedByDisplay: varchar("printed_by_display", { length: 200 }).notNull(),
    printedByUsername: varchar("printed_by_username", { length: 64 }).notNull(),
    fingerprint: varchar("fingerprint", { length: 16 }).notNull(),
    status: varchar("status", { length: 16 }).notNull().default("valid"),
    voidedAt: timestamp("voided_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    uniqueIndex("document_verifications_token_uidx").on(table.token),
    index("document_verifications_entity_idx").on(
      table.docKind,
      table.entityId,
    ),
  ],
);

/** Document files attached to a tenant (expediente). Files are stored on disk. */
export const tenantDocuments = pgTable(
  "tenant_documents",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    tenantId: uuid("tenant_id")
      .notNull()
      .references(() => tenants.id, { onDelete: "cascade" }),
    category: tenantDocumentCategoryEnum("category").notNull(),
    title: varchar("title", { length: 200 }).notNull(),
    notes: text("notes"),
    originalName: varchar("original_name", { length: 260 }).notNull(),
    mimeType: varchar("mime_type", { length: 120 }).notNull(),
    sizeBytes: integer("size_bytes").notNull(),
    /** Posix-style relative path: tenantId/docId__name */
    relativePath: text("relative_path").notNull(),
    createdByUserId: uuid("created_by_user_id").references(() => users.id),
    createdAt: timestamp("created_at", { withTimezone: true })
      .notNull()
      .defaultNow(),
  },
  (table) => [
    index("tenant_documents_tenant_idx").on(table.tenantId),
    index("tenant_documents_tenant_category_idx").on(
      table.tenantId,
      table.category,
    ),
  ],
);
