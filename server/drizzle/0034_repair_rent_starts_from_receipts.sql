-- Occupancy start must not sit after months that already have alquiler activity.
-- Pull rent_starts_on back to the earliest alquiler period when it drifted forward
-- (e.g. rate backfill / reseed created_at), which zeroed «Falta por cobrar».
UPDATE "tenants" AS t
SET "rent_starts_on" = sub.earliest_period
FROM (
  SELECT
    r."tenant_id",
    MIN(make_date(r."period_year", r."period_month", 1)) AS earliest_period
  FROM "receipts" r
  WHERE r."type" = 'alquiler'
    AND r."status" IN ('pagado', 'parcial', 'pendiente')
    AND r."period_year" IS NOT NULL
    AND r."period_month" IS NOT NULL
    AND r."period_month" BETWEEN 1 AND 12
  GROUP BY r."tenant_id"
) AS sub
WHERE t."id" = sub."tenant_id"
  AND (
    t."rent_starts_on" IS NULL
    OR t."rent_starts_on" > sub.earliest_period
  );
