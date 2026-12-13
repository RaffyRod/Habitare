import type {
  AuditLogEntry,
  AuditLogRepository,
  ListAuditLogsFilter,
} from "../../domain/audit.js";
import type { PermissionKey } from "../../domain/permissionCatalog.js";
import { assertHasPermission } from "../../domain/permissions.js";
import type { UserRole } from "../../domain/user.js";

export class ListAuditLogs {
  constructor(private readonly audit: AuditLogRepository) {}

  async execute(
    actorRole: UserRole,
    filter: ListAuditLogsFilter = {},
    actorPermissions?: readonly PermissionKey[] | null,
  ): Promise<AuditLogEntry[]> {
    assertHasPermission(
      { role: actorRole, permissions: [...(actorPermissions ?? [])] },
      "audit.view",
    );
    return this.audit.list(filter);
  }
}
