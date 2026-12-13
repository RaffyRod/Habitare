import { NotFoundError, ValidationError } from "../../domain/errors.js";
import type { AuditLogRepository } from "../../domain/audit.js";
import type { TenantRepository } from "../../domain/tenant.js";
import type {
  TenantDocument,
  TenantDocumentCategory,
  TenantDocumentRepository,
} from "../../domain/tenantDocument.js";
import { ExpedienteFileStore } from "../../infrastructure/files/ExpedienteFileStore.js";

const CATEGORIES: TenantDocumentCategory[] = [
  "contrato",
  "carta_trabajo",
  "identificacion",
  "garantia",
  "otro",
];

export type CreateTenantDocumentCommand = {
  tenantId: string;
  category: TenantDocumentCategory;
  title: string;
  notes?: string | null;
  /** Original file name (used for sanitization). */
  filename: string;
  /** Base64-encoded file content. */
  contentBase64: string;
  mimeType: string;
  actorUserId: string;
  actorUsername: string;
};

/**
 * Validates inputs, decodes the base64 payload, writes the file to disk and
 * inserts the metadata row in the database.
 */
export class CreateTenantDocument {
  constructor(
    private readonly docs: TenantDocumentRepository,
    private readonly tenants: TenantRepository,
    private readonly fileStore: ExpedienteFileStore,
    private readonly audit?: AuditLogRepository | null,
  ) {}

  async execute(input: CreateTenantDocumentCommand): Promise<TenantDocument> {
    const title = input.title.trim();
    if (!title) {
      throw new ValidationError("El título del documento es obligatorio");
    }
    if (!CATEGORIES.includes(input.category)) {
      throw new ValidationError("Categoría de documento inválida");
    }
    if (!input.filename.trim()) {
      throw new ValidationError("Nombre de archivo es obligatorio");
    }
    if (!ExpedienteFileStore.allowedMimeTypes.has(input.mimeType)) {
      throw new ValidationError(
        `Tipo de archivo no permitido: ${input.mimeType}`,
      );
    }

    const buffer = Buffer.from(input.contentBase64, "base64");
    if (buffer.length > ExpedienteFileStore.maxBytes) {
      throw new ValidationError(
        `El archivo excede el límite de ${ExpedienteFileStore.maxBytes / 1024 / 1024} MB`,
      );
    }

    const tenant = await this.tenants.findById(input.tenantId);
    if (!tenant) {
      throw new NotFoundError("Inquilino no encontrado");
    }

    const docId = crypto.randomUUID();
    this.fileStore.ensureRoot();
    const relativePath = this.fileStore.write(
      input.tenantId,
      docId,
      input.filename,
      buffer,
    );

    let doc;
    try {
      doc = await this.docs.create({
        id: docId,
        tenantId: input.tenantId,
        category: input.category,
        title,
        notes: input.notes?.trim() || null,
        originalName: input.filename,
        mimeType: input.mimeType,
        sizeBytes: buffer.length,
        relativePath,
        createdByUserId: input.actorUserId,
      });
    } catch (err) {
      this.fileStore.delete(relativePath);
      throw err;
    }

    if (this.audit) {
      await this.audit.create({
        actorUserId: input.actorUserId,
        actorUsername: input.actorUsername,
        action: "create",
        entityType: "tenant_document",
        entityId: doc.id,
        summary: `Subió documento «${title}» para ${tenant.fullName} (${tenant.apartment})`,
        metadata: {
          tenantId: input.tenantId,
          category: input.category,
          mimeType: input.mimeType,
          sizeBytes: buffer.length,
        },
      });
    }

    return doc;
  }
}
