CREATE TABLE IF NOT EXISTS "maintenance_issue_events" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "maintenance_id" uuid NOT NULL REFERENCES "maintenance_reports"("id") ON DELETE CASCADE,
  "event_type" varchar(40) NOT NULL,
  "summary" varchar(400) NOT NULL,
  "from_value" varchar(120),
  "to_value" varchar(120),
  "actor_user_id" uuid REFERENCES "users"("id"),
  "actor_username" varchar(64),
  "created_at" timestamp with time zone DEFAULT now() NOT NULL
);--> statement-breakpoint
CREATE INDEX IF NOT EXISTS "maintenance_issue_events_maintenance_id_idx"
  ON "maintenance_issue_events" ("maintenance_id", "created_at");
