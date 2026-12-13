ALTER TYPE "public"."audit_entity_type" ADD VALUE IF NOT EXISTS 'tenant_document';
CREATE TYPE "public"."tenant_document_category" AS ENUM('contrato', 'carta_trabajo', 'identificacion', 'garantia', 'otro');
CREATE TABLE "tenant_documents" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "category" "tenant_document_category" NOT NULL,
  "title" varchar(200) NOT NULL,
  "notes" text,
  "original_name" varchar(260) NOT NULL,
  "mime_type" varchar(120) NOT NULL,
  "size_bytes" integer NOT NULL,
  "relative_path" text NOT NULL,
  "created_by_user_id" uuid REFERENCES "users"("id"),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
CREATE INDEX "tenant_documents_tenant_idx" ON "tenant_documents" ("tenant_id");
CREATE INDEX "tenant_documents_tenant_category_idx" ON "tenant_documents" ("tenant_id","category");
