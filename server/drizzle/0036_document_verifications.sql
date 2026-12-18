CREATE TABLE IF NOT EXISTS "document_verifications" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "token" varchar(16) NOT NULL,
  "doc_kind" varchar(32) NOT NULL,
  "doc_number" varchar(80) NOT NULL,
  "entity_id" uuid,
  "company_name" varchar(200) NOT NULL,
  "period_label" varchar(120),
  "apartment" varchar(32),
  "amount_formatted" varchar(64),
  "pay_status" varchar(64),
  "generated_at" timestamp with time zone NOT NULL,
  "printed_at" timestamp with time zone NOT NULL,
  "printed_by_user_id" uuid REFERENCES "users"("id"),
  "printed_by_display" varchar(200) NOT NULL,
  "printed_by_username" varchar(64) NOT NULL,
  "fingerprint" varchar(16) NOT NULL,
  "status" varchar(16) DEFAULT 'valid' NOT NULL,
  "voided_at" timestamp with time zone,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "document_verifications_token_uidx" ON "document_verifications" ("token");
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "document_verifications_entity_idx" ON "document_verifications" ("doc_kind","entity_id");
