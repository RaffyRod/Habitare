-- One active notification per tenant + kind + period (anulada excluded).
-- Prefer keeping the newest row when duplicates already exist.
WITH ranked AS (
  SELECT
    id,
    row_number() OVER (
      PARTITION BY tenant_id, kind, period_year, period_month
      ORDER BY created_at DESC, id DESC
    ) AS rn
  FROM notifications
  WHERE status <> 'anulada'
)
UPDATE notifications n
SET
  status = 'anulada',
  updated_at = now()
FROM ranked r
WHERE n.id = r.id
  AND r.rn > 1;--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "notifications_tenant_kind_period_active_uidx"
  ON "notifications" ("tenant_id", "kind", "period_year", "period_month")
  WHERE "status" <> 'anulada';
