/** UI labels for audit trail (app is Spanish). */

export type AuditActionKey =
  "create" | "update" | "delete" | "deactivate" | "assign" | "login";

export type AuditEntityKey =
  | "user"
  | "work_group"
  | "tenant"
  | "receipt"
  | "unit"
  | "maintenance"
  | "legal_expense"
  | "settings";

const ACTION_ES: Record<AuditActionKey, string> = {
  create: "Crear",
  update: "Editar",
  delete: "Eliminar",
  deactivate: "Dar de baja",
  assign: "Asignar",
  login: "Inicio de sesión",
};

const ENTITY_ES: Record<AuditEntityKey, string> = {
  user: "Usuario",
  work_group: "Grupo de trabajo",
  tenant: "Inquilino",
  receipt: "Recibo",
  unit: "Unidad",
  maintenance: "Mantenimiento",
  legal_expense: "Gasto legal",
  settings: "Configuración",
};

/** Pill / filter group: deactivate → Eliminar, assign → Crear. */
export type AuditActionGroup = "create" | "update" | "delete" | "login";

export function auditActionGroup(action: string): AuditActionGroup {
  if (action === "delete" || action === "deactivate") return "delete";
  if (action === "update") return "update";
  if (action === "login") return "login";
  return "create";
}

export function auditActionLabel(action: string): string {
  if (action in ACTION_ES) {
    return ACTION_ES[action as AuditActionKey];
  }
  return ACTION_ES[auditActionGroup(action)];
}

/** Label for grouped filter/pill (create includes assign). */
export function auditActionGroupLabel(group: AuditActionGroup): string {
  return ACTION_ES[group === "delete" ? "delete" : group];
}

export function auditEntityLabel(entityType: string): string {
  if (entityType in ENTITY_ES) {
    return ENTITY_ES[entityType as AuditEntityKey];
  }
  return entityType;
}

export const AUDIT_ACTION_FILTERS: {
  value: AuditActionGroup;
  label: string;
}[] = [
  { value: "create", label: auditActionGroupLabel("create") },
  { value: "update", label: auditActionGroupLabel("update") },
  { value: "delete", label: auditActionGroupLabel("delete") },
  { value: "login", label: auditActionGroupLabel("login") },
];

export const AUDIT_ENTITY_FILTERS: { value: AuditEntityKey; label: string }[] =
  (Object.entries(ENTITY_ES) as [AuditEntityKey, string][]).map(
    ([value, label]) => ({ value, label }),
  );
