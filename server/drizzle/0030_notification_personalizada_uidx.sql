-- Multiple personalizada per tenant/period allowed.
-- Compare as text so enum labels are not "used" as enum constants in-TX
-- (Postgres 55P04 if ADD VALUE from an earlier file is still uncommitted).
DROP INDEX IF EXISTS "notifications_tenant_kind_period_active_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "notifications_tenant_kind_period_active_uidx"
  ON "notifications" ("tenant_id", "kind", "period_year", "period_month")
  WHERE "status"::text <> 'anulada'
    AND "kind"::text IN ('aumento', 'desalojo', 'mora');
