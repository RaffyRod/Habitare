DO $$ BEGIN
  CREATE TYPE "public"."rent_recurrence" AS ENUM('monthly', 'annual');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "rent_recurrence" "rent_recurrence" NOT NULL DEFAULT 'monthly';
--> statement-breakpoint
ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "billing_month" integer;
