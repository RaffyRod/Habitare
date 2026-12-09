DO $$ BEGIN
  CREATE TYPE "public"."pay_frequency" AS ENUM('monthly', 'biweekly', 'weekly');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employees" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "full_name" varchar(200) NOT NULL,
  "role_title" varchar(120) NOT NULL,
  "salary_amount" numeric(12, 2) NOT NULL,
  "pay_frequency" "pay_frequency" NOT NULL DEFAULT 'monthly',
  "is_active" boolean DEFAULT true NOT NULL,
  "notes" text,
  "created_by_user_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employees" ADD CONSTRAINT "employees_created_by_user_id_users_id_fk"
    FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id")
    ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employees_active_idx" ON "employees" ("is_active");
--> statement-breakpoint
ALTER TABLE "ganancias_periods" ADD COLUMN IF NOT EXISTS "salaries" numeric(12, 2) NOT NULL DEFAULT 0;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TYPE "public"."audit_entity_type" ADD VALUE IF NOT EXISTS 'employee';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
