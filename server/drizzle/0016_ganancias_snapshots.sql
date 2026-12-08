CREATE TABLE IF NOT EXISTS "ganancias_periods" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "period_year" integer NOT NULL,
  "period_month" integer NOT NULL,
  "income" numeric(12, 2) NOT NULL,
  "maint_apts" numeric(12, 2) NOT NULL,
  "maint_areas" numeric(12, 2) NOT NULL,
  "legal" numeric(12, 2) NOT NULL,
  "egresos" numeric(12, 2) NOT NULL,
  "gain" numeric(12, 2) NOT NULL,
  "faltante" numeric(12, 2) NOT NULL,
  "computed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ganancias_periods_ym_uidx" ON "ganancias_periods" ("period_year","period_month");
--> statement-breakpoint
CREATE TABLE IF NOT EXISTS "ganancias_period_apts" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "period_id" uuid NOT NULL,
  "section" varchar(8) NOT NULL,
  "apartment" varchar(16) NOT NULL,
  "tenant_name" varchar(200) NOT NULL,
  "income" numeric(12, 2) NOT NULL,
  "maint" numeric(12, 2) NOT NULL,
  "legal" numeric(12, 2) NOT NULL,
  "egresos" numeric(12, 2) NOT NULL,
  "gain" numeric(12, 2) NOT NULL,
  "faltante" numeric(12, 2) NOT NULL
);
--> statement-breakpoint
DO $$ BEGIN
 ALTER TABLE "ganancias_period_apts" ADD CONSTRAINT "ganancias_period_apts_period_id_ganancias_periods_id_fk" FOREIGN KEY ("period_id") REFERENCES "public"."ganancias_periods"("id") ON DELETE cascade ON UPDATE no action;
EXCEPTION
 WHEN duplicate_object THEN null;
END $$;
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "ganancias_period_apts_uidx" ON "ganancias_period_apts" ("period_id","section","apartment");
