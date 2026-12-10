import { z } from "zod";

export const loginBodySchema = z.object({
  username: z.string().min(1).max(64),
  password: z.string().min(1).max(128),
});

export const updateOwnProfileBodySchema = z
  .object({
    username: z.string().min(3).max(64).optional(),
    displayName: z.string().min(1).max(160).optional(),
    email: z.string().email().nullable().optional(),
    currentPassword: z.string().min(1).max(128).optional(),
    newPassword: z.string().min(6).max(128).optional(),
  })
  .refine(
    (body) =>
      body.username !== undefined ||
      body.displayName !== undefined ||
      body.email !== undefined ||
      (body.newPassword !== undefined && body.newPassword.length > 0),
    { message: "No hay cambios para guardar" },
  );

export const createTenantBodySchema = z.object({
  section: z.string().min(1).max(8),
  apartment: z.string().min(1).max(16),
  fullName: z.string().min(1).max(200),
  phone: z.string().max(40).nullable().optional(),
  rentAmount: z.number().nonnegative(),
  paymentDay: z.number().int().min(1).max(30),
  contractExpiresOn: z.string().date().nullable().optional(),
});

export const updateTenantBodySchema = createTenantBodySchema.partial();

export const createReceiptBodySchema = z
  .object({
    tenantId: z.string().uuid(),
    type: z.enum([
      "alquiler",
      "mantenimiento",
      "servicios",
      "otro",
      "deposito",
    ]),
    issueDate: z.string().date(),
    periodYear: z.number().int().min(2000).max(2100),
    periodMonth: z.number().int().min(1).max(12),
    amount: z.number().nonnegative(),
    status: z.enum(["pagado", "parcial", "pendiente"]).default("pagado"),
    details: z
      .object({
        kind: z.enum(["deposito", "mensualidad"]).optional(),
        amounts: z.array(z.number().nonnegative()).min(1).max(12).optional(),
        receivedFrom: z.string().max(200).optional(),
        deliveredTo: z.string().max(200).optional(),
        payMethod: z.string().max(120).optional(),
        bankRef: z.string().max(200).optional(),
        notes: z.string().max(100).optional(),
        amountWords: z.string().max(500).optional(),
        unitLabel: z.string().max(120).optional(),
        address: z.string().max(300).optional(),
        city: z.string().max(120).optional(),
        partialAmount: z.number().nonnegative().optional(),
        cobro: z
          .object({
            confirmedStatus: z
              .enum(["pagado", "parcial", "pendiente"])
              .optional(),
            partialAmount: z.number().nonnegative().optional(),
            partialDate: z.string().date().optional(),
            remainingAmount: z.number().nonnegative().optional(),
            dueDate: z.string().date().optional(),
          })
          .optional(),
      })
      .optional()
      .nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.status !== "parcial") return;
    const fromCobro = data.details?.cobro?.partialAmount;
    const direct = data.details?.partialAmount;
    const partial =
      typeof fromCobro === "number" && Number.isFinite(fromCobro)
        ? fromCobro
        : typeof direct === "number" && Number.isFinite(direct)
          ? direct
          : null;
    if (partial == null || partial <= 0) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "PARTIAL_AMOUNT_REQUIRED",
        path: ["details", "cobro", "partialAmount"],
      });
    }
  });

export const updateReceiptBodySchema = z.object({
  type: z.enum(["alquiler", "mantenimiento", "servicios", "otro", "deposito"]),
  issueDate: z.string().date(),
  periodYear: z.number().int().min(2000).max(2100),
  periodMonth: z.number().int().min(1).max(12),
  amount: z.number().nonnegative(),
  status: z.enum(["pagado", "parcial", "pendiente"]),
  adminPassword: z.string().min(1).max(128),
});

export const voidReceiptBodySchema = z.object({
  reason: z.string().min(3).max(500),
  adminPassword: z.string().min(1).max(128),
});

export const deleteUnitBodySchema = z.object({
  adminPassword: z.string().min(1).max(128),
});

export const createNotificationBodySchema = z.object({
  number: z.string().min(8).max(48),
  tenantId: z.string().uuid(),
  kind: z.enum(["aumento", "desalojo", "mora"]),
  issueDate: z.string().date(),
  periodYear: z.number().int().min(2000).max(2100).optional(),
  periodMonth: z.number().int().min(1).max(12).optional(),
  currentRentAmount: z.number().nonnegative().nullable().optional(),
  newRentAmount: z.number().nonnegative().nullable().optional(),
  percent: z.number().nonnegative().nullable().optional(),
  effectiveDate: z.string().date(),
  contractDate: z.string().date().nullable().optional(),
  letterCity: z.string().max(120).nullable().optional(),
  filePath: z.string().max(500).nullable().optional(),
});

export const updateNotificationBodySchema = z.object({
  kind: z.enum(["aumento", "desalojo", "mora"]),
  issueDate: z.string().date(),
  periodYear: z.number().int().min(2000).max(2100),
  periodMonth: z.number().int().min(1).max(12),
  currentRentAmount: z.number().nonnegative().nullable(),
  newRentAmount: z.number().nonnegative().nullable(),
  percent: z.number().nonnegative().nullable(),
  effectiveDate: z.string().date(),
  contractDate: z.string().date().nullable(),
  letterCity: z.string().max(120).nullable(),
  status: z.enum(["emitida", "anulada", "cobrada", "desestimada"]),
  adminPassword: z.string().min(1).max(128),
});

export const updateMoraStatusBodySchema = z.object({
  status: z.enum(["emitida", "cobrada", "desestimada"]),
  adminPassword: z.string().min(1).max(128).optional(),
});

export const updateMoraPercentBodySchema = z.object({
  moraPercent: z.number().min(0).max(100),
  adminPassword: z.string().min(1).max(128),
});

export const createUserBodySchema = z.object({
  username: z.string().min(1).max(64),
  displayName: z.string().min(1).max(160),
  email: z.string().email().nullable().optional(),
  role: z.enum(["admin", "subadmin", "operator"]).default("subadmin"), // super_admin is seed-only
  password: z.string().min(6).max(128),
  permissions: z.array(z.string().min(1).max(64)).optional(),
});

export const setUserPermissionsBodySchema = z.object({
  permissions: z.array(z.string().min(1).max(64)),
});

export const createWorkGroupBodySchema = z.object({
  name: z.string().min(1).max(120),
  slug: z.string().min(1).max(64).optional(),
  description: z.string().max(500).nullable().optional(),
});

export const assignUserToGroupBodySchema = z.object({
  userId: z.string().uuid(),
});

export const deactivateTenantBodySchema = z.object({
  inactiveFrom: z.string().date(),
  adminPassword: z.string().min(1).max(128),
  markUnitAvailable: z.boolean().optional().default(false),
  /** Localized inventory note when marking the unit available (e.g. Disponible / Available). */
  availableNote: z.string().trim().min(1).max(80).optional(),
});

export const reactivateTenantBodySchema = z.object({
  adminPassword: z.string().min(1).max(128),
});

export const createUnitBodySchema = z.object({
  section: z.string().min(1).max(8),
  apartment: z.string().min(1).max(16),
  notes: z.string().max(500).nullable().optional(),
});

export const updateUnitBodySchema = z.object({
  section: z.string().min(1).max(8).optional(),
  apartment: z.string().min(1).max(16).optional(),
  notes: z.string().max(500).nullable().optional(),
  isActive: z.boolean().optional(),
});

export const maintenanceCategorySchema = z.enum([
  "plomeria",
  "electricidad",
  "pintura",
  "limpieza",
  "seguridad",
  "estructura",
  "general",
  "otro",
]);

export const maintenanceStatusSchema = z.enum([
  "todo",
  "in_progress",
  "done",
  "archived",
]);

export const createMaintenanceBodySchema = z.object({
  title: z.string().min(1).max(200),
  description: z.string().max(2000).nullable().optional(),
  cost: z.number().nonnegative(),
  scope: z.enum(["apartment", "area", "tenant", "infrastructure"]),
  section: z.string().max(8).nullable().optional(),
  apartment: z.string().max(16).nullable().optional(),
  areaName: z.string().max(120).nullable().optional(),
  tenantId: z.string().uuid().nullable().optional(),
  periodKind: z.enum(["week", "month", "year"]),
  periodYear: z.number().int().min(2000).max(2100),
  periodMonth: z.number().int().min(1).max(12).nullable().optional(),
  periodWeek: z.number().int().min(1).max(53).nullable().optional(),
  performedOn: z.string().date(),
  status: maintenanceStatusSchema.optional(),
  category: maintenanceCategorySchema.optional(),
  boardOrder: z.number().int().optional(),
});

export const updateMaintenanceBodySchema = z.object({
  status: maintenanceStatusSchema.optional(),
  category: maintenanceCategorySchema.optional(),
  boardOrder: z.number().int().optional(),
  title: z.string().min(1).max(200).optional(),
  description: z.string().max(2000).nullable().optional(),
  cost: z.number().nonnegative().optional(),
});

const legalExpenseKindSchema = z.enum([
  "abogado",
  "notario",
  "demanda",
  "alguacil",
  "otro",
]);
const legalExpenseStatusSchema = z.enum([
  "abierto",
  "en_proceso",
  "pagado",
  "cerrado",
]);

export const createLegalExpenseBodySchema = z.object({
  tenantId: z.string().uuid(),
  kind: legalExpenseKindSchema,
  detail: z.string().min(1).max(240),
  notes: z.string().max(2000).nullable().optional(),
  amount: z.number().nonnegative(),
  expenseDate: z.string().date(),
  status: legalExpenseStatusSchema.optional(),
});

export const updateLegalExpenseBodySchema = z.object({
  tenantId: z.string().uuid().optional(),
  kind: legalExpenseKindSchema.optional(),
  detail: z.string().min(1).max(240).optional(),
  notes: z.string().max(2000).nullable().optional(),
  amount: z.number().nonnegative().optional(),
  expenseDate: z.string().date().optional(),
  status: legalExpenseStatusSchema.optional(),
});

export const deleteLegalExpenseBodySchema = z.object({
  adminPassword: z.string().min(1),
});

export const deleteEmployeeBodySchema = z.object({
  adminPassword: z.string().min(1).max(128),
});

export const payFrequencySchema = z.enum(["monthly", "biweekly", "weekly"]);
export const workScheduleSchema = z.enum(["mon_fri", "mon_sat", "all_week"]);

export const createEmployeeBodySchema = z.object({
  fullName: z.string().min(1).max(200),
  roleTitle: z.string().min(1).max(120),
  salaryAmount: z.number().nonnegative(),
  payFrequency: payFrequencySchema,
  workSchedule: workScheduleSchema.optional(),
  isActive: z.boolean().optional(),
  hiredOn: z.string().date(),
  leftOn: z.string().date().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const updateEmployeeBodySchema = z.object({
  fullName: z.string().min(1).max(200).optional(),
  roleTitle: z.string().min(1).max(120).optional(),
  salaryAmount: z.number().nonnegative().optional(),
  payFrequency: payFrequencySchema.optional(),
  workSchedule: workScheduleSchema.optional(),
  isActive: z.boolean().optional(),
  hiredOn: z.string().date().optional(),
  leftOn: z.string().date().nullable().optional(),
  notes: z.string().max(2000).nullable().optional(),
  adminPassword: z.string().min(1).max(128),
});

export const createEmployeeVacationBodySchema = z.object({
  employeeId: z.string().uuid(),
  startDate: z.string().date(),
  endDate: z.string().date(),
  notes: z.string().max(2000).nullable().optional(),
});

export const updateEmployeeVacationBodySchema = z.object({
  startDate: z.string().date().optional(),
  endDate: z.string().date().optional(),
  notes: z.string().max(2000).nullable().optional(),
});

export const importTenantsBodySchema = z.object({
  filename: z.string().min(1).max(260),
  contentBase64: z.string().min(1),
  defaultPaymentDay: z.number().int().min(1).max(30).optional(),
});

export const restoreBackupBodySchema = z.object({
  filename: z.string().min(1).max(260),
  contentBase64: z.string().min(1),
});
