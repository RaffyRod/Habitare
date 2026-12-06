import type {
  AuditLogEntry,
  AuditLogRepository,
  CreateAuditLogInput,
} from "../../domain/audit.js";

/** Thin wrapper so application services share one audit entry point. */
export class RecordAudit {
  constructor(private readonly audit: AuditLogRepository) {}

  async execute(input: CreateAuditLogInput): Promise<AuditLogEntry> {
    return this.audit.create(input);
  }
}
