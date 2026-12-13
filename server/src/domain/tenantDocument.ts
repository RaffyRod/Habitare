export type TenantDocumentCategory =
  "contrato" | "carta_trabajo" | "identificacion" | "garantia" | "otro";

export type TenantDocument = {
  id: string;
  tenantId: string;
  category: TenantDocumentCategory;
  title: string;
  notes: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  /** Posix-style relative path stored in DB: tenantId/docId__name */
  relativePath: string;
  createdByUserId: string | null;
  createdAt: Date;
};

export type CreateTenantDocumentInput = {
  /** Optional fixed id so disk path matches the DB row. */
  id?: string;
  tenantId: string;
  category: TenantDocumentCategory;
  title: string;
  notes?: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  relativePath: string;
  createdByUserId?: string | null;
};

export type ListTenantDocumentsFilter = {
  tenantId: string;
  category?: TenantDocumentCategory;
};

/** Port — document files tied to a tenant (expediente). */
export interface TenantDocumentRepository {
  create(input: CreateTenantDocumentInput): Promise<TenantDocument>;
  findById(id: string): Promise<TenantDocument | null>;
  list(filter: ListTenantDocumentsFilter): Promise<TenantDocument[]>;
  delete(id: string): Promise<boolean>;
}
