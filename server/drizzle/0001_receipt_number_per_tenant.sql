ALTER TABLE "receipts" DROP CONSTRAINT IF EXISTS "receipts_number_unique";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "receipts_tenant_number_uidx" ON "receipts" ("tenant_id","number");