CREATE TYPE "public"."notification_kind" AS ENUM('aumento', 'desalojo');--> statement-breakpoint
CREATE TYPE "public"."notification_status" AS ENUM('emitida', 'anulada');--> statement-breakpoint
CREATE TABLE "notifications" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"number" varchar(48) NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" "notification_kind" NOT NULL,
	"issue_date" date NOT NULL,
	"period_year" integer NOT NULL,
	"period_month" integer NOT NULL,
	"current_rent_amount" numeric(12, 2),
	"new_rent_amount" numeric(12, 2),
	"percent" numeric(6, 2),
	"effective_date" date NOT NULL,
	"contract_date" date,
	"letter_city" varchar(120),
	"status" "notification_status" DEFAULT 'emitida' NOT NULL,
	"file_path" text,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "notifications_number_uidx" ON "notifications" USING btree ("number");