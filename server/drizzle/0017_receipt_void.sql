ALTER TYPE "public"."payment_status" ADD VALUE IF NOT EXISTS 'anulado';--> statement-breakpoint
ALTER TYPE "public"."audit_action" ADD VALUE IF NOT EXISTS 'void';
