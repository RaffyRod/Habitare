-- Custom (personalizada) notifications: kind + free-form subject/body/charge.
-- Enum ADD VALUE must commit before it can appear in indexes (see 0030).
ALTER TYPE "public"."notification_kind" ADD VALUE IF NOT EXISTS 'personalizada';--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "subject" varchar(240);--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "body_text" text;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "charge_amount" numeric(12, 2);
