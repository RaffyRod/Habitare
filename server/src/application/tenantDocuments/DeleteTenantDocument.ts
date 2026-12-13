import { NotFoundError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { TenantDocumentRepository } from "../../domain/tenantDocument.js";
import type { ExpedienteFileStore } from "../../infrastructure/files/ExpedienteFileStore.js";

export type DeleteTenantDocumentCommand = {
  docId: string;
  actorUserId: string;
  actorUsername: string;
};

/** Deletes a tenant document: removes the file from disk then the DB row. */
export class DeleteTenantDocument {
  constructor(
    private readonly docs: TenantDocumentRepository,
    private readonly fileStore: ExpedienteFileStore,
    private readonly audit?: AuditLogRepository | null,
  ) {}

  async execute(input: DeleteTenantDocumentCommand): Promise<void> {
    const doc = await this.docs.findById(input.docId);
    if (!doc) {
      throw new NotFoundError("Documento no encontrado");
    }

    this.fileStore.delete(doc.relativePath);
    await this.docs.delete(input.docId);

    if (this.audit) {
      await this.audit.create({
        actorUserId: input.actorUserId,
        actorUsername: input.actorUsername,
        action: "delete",
        entityType: "tenant_document",
        entityId: input.docId,
        summary: `Eliminó documento «${doc.title}» del inquilino ${doc.tenantId}`,
        metadata: { tenantId: doc.tenantId, category: doc.category },
      });
    }
  }
}
