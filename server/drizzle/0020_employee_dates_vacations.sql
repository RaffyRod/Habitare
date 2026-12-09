ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "hired_on" date;
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "left_on" date;
--> statement-breakpoint
UPDATE "employees"
SET "hired_on" = COALESCE("hired_on", ("created_at" AT TIME ZONE 'UTC')::date)
WHERE "hired_on" IS NULL;
--> statement-breakpoint
ALTER TABLE "employees" ALTER COLUMN "hired_on" SET NOT NULL;
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "employee_vacations" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "employee_id" uuid NOT NULL,
  "start_date" date NOT NULL,
  "end_date" date NOT NULL,
  "notes" text,
  "created_by_user_id" uuid,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_vacations" ADD CONSTRAINT "employee_vacations_employee_id_employees_id_fk"
    FOREIGN KEY ("employee_id") REFERENCES "public"."employees"("id")
    ON DELETE cascade ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
DO $$ BEGIN
  ALTER TABLE "employee_vacations" ADD CONSTRAINT "employee_vacations_created_by_user_id_users_id_fk"
    FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id")
    ON DELETE set null ON UPDATE no action;
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employee_vacations_employee_idx"
  ON "employee_vacations" ("employee_id");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "employee_vacations_dates_idx"
  ON "employee_vacations" ("start_date", "end_date");
--> statement-breakpoint
DO $$ BEGIN
  ALTER TYPE "public"."audit_entity_type" ADD VALUE IF NOT EXISTS 'employee_vacation';
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
