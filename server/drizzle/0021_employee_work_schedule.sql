DO $$ BEGIN
  CREATE TYPE "public"."work_schedule" AS ENUM('mon_fri', 'mon_sat', 'all_week');
EXCEPTION
  WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
ALTER TABLE "employees" ADD COLUMN IF NOT EXISTS "work_schedule" "work_schedule" NOT NULL DEFAULT 'mon_fri';
