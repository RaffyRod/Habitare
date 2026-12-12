ALTER TABLE "tenants" ADD COLUMN IF NOT EXISTS "email" varchar(255);
ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "gmail_app_password" text;
ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "email_reminders_enabled" boolean NOT NULL DEFAULT true;

CREATE TABLE IF NOT EXISTS "email_dispatches" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "kind" varchar(32) NOT NULL,
  "period_year" integer NOT NULL,
  "period_month" integer NOT NULL,
  "to_email" varchar(255) NOT NULL,
  "subject" varchar(240) NOT NULL,
  "status" varchar(16) NOT NULL DEFAULT 'sent',
  "error_message" text,
  "sent_at" timestamptz NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS "email_dispatches_tenant_kind_period_sent_uidx"
  ON "email_dispatches" ("tenant_id", "kind", "period_year", "period_month")
  WHERE "status" = 'sent';
