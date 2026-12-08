ALTER TYPE "public"."receipt_type" ADD VALUE IF NOT EXISTS 'deposito';
ALTER TABLE "receipts" ADD COLUMN IF NOT EXISTS "details" jsonb;
