import type {
  AuditLogEntry,
  AuditLogRepository,
  ListAuditLogsFilter,
} from "../../domain/audit.js";
import { assertCanManageUsers } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListAuditLogs {
  constructor(private readonly audit: AuditLogRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListAuditLogsFilter = {},
  ): Promise<AuditLogEntry[]> {
    assertCanManageUsers(actorRole);
    return this.audit.list(filter);
  }
}
