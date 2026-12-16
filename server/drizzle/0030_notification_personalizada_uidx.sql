-- Multiple personalizada per tenant/period allowed.
-- Relies on migratePostgres committing each file so enum labels
-- from earlier migrations (e.g. mora) are usable here.
DROP INDEX IF EXISTS "notifications_tenant_kind_period_active_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "notifications_tenant_kind_period_active_uidx"
  ON "notifications" ("tenant_id", "kind", "period_year", "period_month")
  WHERE "status" <> 'anulada'
    AND "kind" IN ('aumento', 'desalojo', 'mora');
