import type {
  TenantDocument,
  TenantDocumentCategory,
  TenantDocumentRepository,
} from "../../domain/tenantDocument.js";

export type ListTenantDocumentsQuery = {
  tenantId: string;
  category?: TenantDocumentCategory;
};

/** Returns all documents for a tenant, optionally filtered by category. */
export class ListTenantDocuments {
  constructor(private readonly docs: TenantDocumentRepository) {}

  async execute(query: ListTenantDocumentsQuery): Promise<TenantDocument[]> {
    return this.docs.list({
      tenantId: query.tenantId,
      category: query.category,
    });
  }
}
