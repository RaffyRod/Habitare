export type AuditAction =
  | "create"
  | "update"
  | "delete"
  | "deactivate"
  | "reactivate"
  | "assign"
  | "login"
  | "void";

export type AuditEntityType =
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
  | "tenant_document";

export type AuditLogEntry = {
  id: string;
  actorUserId: string | null;
  actorUsername: string | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId: string | null;
  summary: string;
  metadata: Record<string, unknown> | null;
  createdAt: Date;
};

export type CreateAuditLogInput = {
  actorUserId?: string | null;
  actorUsername?: string | null;
  action: AuditAction;
  entityType: AuditEntityType;
  entityId?: string | null;
  summary: string;
  metadata?: Record<string, unknown> | null;
};

export type ListAuditLogsFilter = {
  limit?: number;
  entityType?: AuditEntityType;
  actorUserId?: string;
};

/** Port — change history / audit trail. */
export interface AuditLogRepository {
  create(input: CreateAuditLogInput): Promise<AuditLogEntry>;
  list(filter?: ListAuditLogsFilter): Promise<AuditLogEntry[]>;
}
