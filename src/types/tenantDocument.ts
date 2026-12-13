export type TenantDocumentCategory =
  "contrato" | "carta_trabajo" | "identificacion" | "garantia" | "otro";

export type TenantDocumentDto = {
  id: string;
  tenantId: string;
  category: TenantDocumentCategory;
  title: string;
  notes: string | null;
  originalName: string;
  mimeType: string;
  sizeBytes: number;
  createdByUserId: string | null;
  createdAt: string;
};

export const TENANT_DOCUMENT_CATEGORIES: TenantDocumentCategory[] = [
  "contrato",
  "carta_trabajo",
  "identificacion",
  "garantia",
  "otro",
];
