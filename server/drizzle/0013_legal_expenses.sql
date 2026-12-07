CREATE TYPE "public"."legal_expense_kind" AS ENUM('abogado', 'notario', 'demanda', 'alguacil', 'otro');--> statement-breakpoint
CREATE TYPE "public"."legal_expense_status" AS ENUM('abierto', 'en_proceso', 'pagado', 'cerrado');--> statement-breakpoint
ALTER TYPE "public"."audit_entity_type" ADD VALUE 'legal_expense';--> statement-breakpoint
CREATE TABLE "legal_expenses" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"tenant_id" uuid NOT NULL,
	"kind" "legal_expense_kind" NOT NULL,
	"detail" varchar(240) NOT NULL,
	"notes" text,
	"amount" numeric(12, 2) DEFAULT '0' NOT NULL,
	"expense_date" date NOT NULL,
	"status" "legal_expense_status" DEFAULT 'abierto' NOT NULL,
	"created_by_user_id" uuid,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
ALTER TABLE "legal_expenses" ADD CONSTRAINT "legal_expenses_tenant_id_tenants_id_fk" FOREIGN KEY ("tenant_id") REFERENCES "public"."tenants"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "legal_expenses" ADD CONSTRAINT "legal_expenses_created_by_user_id_users_id_fk" FOREIGN KEY ("created_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "legal_expenses_tenant_idx" ON "legal_expenses" USING btree ("tenant_id");--> statement-breakpoint
CREATE INDEX "legal_expenses_date_idx" ON "legal_expenses" USING btree ("expense_date");
