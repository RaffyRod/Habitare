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

export const createReceiptBodySchema = z.object({
  tenantId: z.string().uuid(),
  type: z.enum(["alquiler", "mantenimiento", "servicios", "otro"]),
  issueDate: z.string().date(),
  periodYear: z.number().int().min(2000).max(2100),
  periodMonth: z.number().int().min(1).max(12),
  amount: z.number().nonnegative(),
  status: z.enum(["pagado", "parcial", "pendiente"]).default("pagado"),
});

export const updateReceiptBodySchema = z.object({
  type: z.enum(["alquiler", "mantenimiento", "servicios", "otro"]),
  issueDate: z.string().date(),
  periodYear: z.number().int().min(2000).max(2100),
  periodMonth: z.number().int().min(1).max(12),
  amount: z.number().nonnegative(),
  status: z.enum(["pagado", "parcial", "pendiente"]),
  adminPassword: z.string().min(1).max(128),
});

export const createUserBodySchema = z.object({
  username: z.string().min(1).max(64),
  displayName: z.string().min(1).max(160),
  email: z.string().email().nullable().optional(),
  role: z.enum(["admin", "subadmin", "operator"]).default("subadmin"),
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

export const importTenantsBodySchema = z.object({
  filename: z.string().min(1).max(260),
  contentBase64: z.string().min(1),
  defaultPaymentDay: z.number().int().min(1).max(30).optional(),
});

export const restoreBackupBodySchema = z.object({
  filename: z.string().min(1).max(260),
  contentBase64: z.string().min(1),
});
