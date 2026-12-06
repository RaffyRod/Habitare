CREATE TYPE "public"."maintenance_scope" AS ENUM('apartment', 'area', 'tenant');--> statement-breakpoint
CREATE TYPE "public"."maintenance_period_kind" AS ENUM('week', 'month', 'year');--> statement-breakpoint
CREATE TABLE "maintenance_reports" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"title" varchar(200) NOT NULL,
	"description" text,
	"cost" numeric(12, 2) DEFAULT '0' NOT NULL,
	"scope" "maintenance_scope" NOT NULL,
	"section" varchar(8),
	"apartment" varchar(16),
	"area_name" varchar(120),
	"tenant_id" uuid,
	"period_kind" "maintenance_period_kind" NOT NULL,
	"period_year" integer NOT NULL,
	"period_month" integer,
	"period_week" integer,
	"performed_on" date NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "maintenance_reports" ADD CONSTRAINT "maintenance_reports_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "maintenance_reports" ADD CONSTRAINT "maintenance_reports_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;
