CREATE TYPE "public"."payment_status" AS ENUM('pagado', 'parcial', 'pendiente');--> statement-breakpoint
CREATE TYPE "public"."receipt_type" AS ENUM('alquiler', 'mantenimiento', 'servicios', 'otro');--> statement-breakpoint
CREATE TYPE "public"."user_role" AS ENUM('admin', 'operator');--> statement-breakpoint
CREATE TABLE "app_settings" (
	"id" integer PRIMARY KEY DEFAULT 1 NOT NULL,
	"residential_name" varchar(200) DEFAULT 'Moreta Reyes Residencial' NOT NULL,
	"login_subtitle" varchar(240) DEFAULT 'Administración · Moreta Reyes Residencial' NOT NULL,
	"sidebar_label" varchar(80) DEFAULT 'Moreta Reyes' NOT NULL,
	"admin_email" varchar(255),
	"landlord_name" varchar(160),
	"landlord_id" varchar(64),
	"landlord_phone" varchar(40),
	"default_city" varchar(120),
	"residential_address" text,
	"receipts_root_path" text DEFAULT 'Mis Documentos\Habitare' NOT NULL,
	"reminders_enabled" boolean DEFAULT true NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "receipts" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" varchar(32) NOT NULL,
	"tenant_id" uuid NOT NULL,
	"type" "receipt_type" DEFAULT 'alquiler' NOT NULL,
	"issue_date" date NOT NULL,
	"period_year" integer NOT NULL,
	"period_month" integer NOT NULL,
	"amount" numeric(12, 2) NOT NULL,
	"status" "payment_status" DEFAULT 'pagado' NOT NULL,
	"file_path" text,
	"is_historic" boolean DEFAULT false NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "receipts_number_unique" UNIQUE("number")
);
--> statement-breakpoint
CREATE TABLE "tenants" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"section" varchar(8) NOT NULL,
	"apartment" varchar(16) NOT NULL,
	"full_name" varchar(200) NOT NULL,
	"phone" varchar(40),
	"rent_amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"payment_day" integer DEFAULT 5 NOT NULL,
	"contract_expires_on" date,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"username" varchar(64) NOT NULL,
	"display_name" varchar(160) NOT NULL,
	"email" varchar(255),
	"role" "user_role" DEFAULT 'operator' NOT NULL,
	"password_hash" text NOT NULL,
	"is_active" boolean DEFAULT true NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_username_unique" UNIQUE("username")
);
--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "receipts" ADD CONSTRAINT "receipts_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;