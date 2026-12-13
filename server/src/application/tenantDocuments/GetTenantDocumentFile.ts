import type {
  TenantDocument,
  TenantDocumentRepository,
} from "../../domain/tenantDocument.js";
import type { ExpedienteFileStore } from "../../infrastructure/files/ExpedienteFileStore.js";

export type TenantDocumentFile = {
  doc: TenantDocument;
  /** Null when the DB row exists but the file is missing on disk. */
  buffer: Buffer | null;
};

/** Returns document metadata (and bytes when present), or null when the row is missing. */
export class GetTenantDocumentFile {
  constructor(
    private readonly docs: TenantDocumentRepository,
    private readonly fileStore: ExpedienteFileStore,
  ) {}

  async execute(docId: string): Promise<TenantDocumentFile | null> {
    const doc = await this.docs.findById(docId);
    if (!doc) return null;
    const buffer = this.fileStore.read(doc.relativePath);
    return { doc, buffer };
  }
}
