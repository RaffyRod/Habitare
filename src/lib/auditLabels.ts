import { translate, type MessageKey } from "../i18n/messages";
import type { AppLocale } from "./locale";

/** UI labels for audit trail (locale-aware via messages). */

export type AuditActionKey =
  "create" | "update" | "delete" | "deactivate" | "assign" | "login" | "void";

export type AuditEntityKey =
  | "user"
  | "work_group"
  | "tenant"
  | "receipt"
  | "unit"
  | "maintenance"
  | "legal_expense"
  | "settings"
  | "notification";

/** Pill / filter group: deactivate → delete, assign → create. */
export type AuditActionGroup = "create" | "update" | "delete" | "login";

export const AUDIT_ENTITY_KEYS: AuditEntityKey[] = [
  "user",
  "work_group",
  "tenant",
  "receipt",
  "unit",
  "maintenance",
  "legal_expense",
  "settings",
  "notification",
];

export const AUDIT_ACTION_GROUPS: AuditActionGroup[] = [
  "create",
  "update",
  "delete",
  "login",
];

export function auditActionGroup(action: string): AuditActionGroup {
  if (action === "delete" || action === "deactivate" || action === "void") {
    return "delete";
  }
  if (action === "update") return "update";
  if (action === "login") return "login";
  return "create";
}

export function auditActionMessageKey(action: string): MessageKey {
  if (
    action === "create" ||
    action === "update" ||
    action === "delete" ||
    action === "deactivate" ||
    action === "assign" ||
    action === "login" ||
    action === "void"
  ) {
    return `audit.action.${action}` as MessageKey;
  }
  return `audit.action.${auditActionGroup(action)}` as MessageKey;
}

export function auditActionGroupMessageKey(
  group: AuditActionGroup,
): MessageKey {
  return `audit.action.${group === "delete" ? "delete" : group}` as MessageKey;
}

export function auditEntityMessageKey(entityType: string): MessageKey | null {
  if ((AUDIT_ENTITY_KEYS as readonly string[]).includes(entityType)) {
    return `audit.entity.${entityType}` as MessageKey;
  }
  return null;
}

/** @deprecated Prefer translate + auditActionMessageKey; kept for non-React callers. */
export function auditActionLabel(
  action: string,
  locale: AppLocale = "es",
): string {
  return translate(locale, auditActionMessageKey(action));
}

/** @deprecated Prefer translate + auditActionGroupMessageKey. */
export function auditActionGroupLabel(
  group: AuditActionGroup,
  locale: AppLocale = "es",
): string {
  return translate(locale, auditActionGroupMessageKey(group));
}

/** @deprecated Prefer translate + auditEntityMessageKey. */
export function auditEntityLabel(
  entityType: string,
  locale: AppLocale = "es",
): string {
  const key = auditEntityMessageKey(entityType);
  return key ? translate(locale, key) : entityType;
}

export const AUDIT_ACTION_FILTERS: {
  value: AuditActionGroup;
  label: string;
}[] = AUDIT_ACTION_GROUPS.map((value) => ({
  value,
  label: auditActionGroupLabel(value, "es"),
}));

export const AUDIT_ENTITY_FILTERS: { value: AuditEntityKey; label: string }[] =
  AUDIT_ENTITY_KEYS.map((value) => ({
    value,
    label: auditEntityLabel(value, "es"),
  }));
