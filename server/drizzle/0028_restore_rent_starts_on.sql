-- rent_starts_on is occupancy / expected-rent start, not the latest rate.
-- Restore it to the earliest tenant_rent_rates.effective_from when a later
-- adjust-rent moved it forward and erased past months on the Dashboard.
UPDATE "tenants" AS t
SET "rent_starts_on" = sub."min_from"
FROM (
  SELECT
    "tenant_id",
    MIN("effective_from") AS "min_from"
  FROM "tenant_rent_rates"
  GROUP BY "tenant_id"
) AS sub
WHERE t."id" = sub."tenant_id"
  AND (
    t."rent_starts_on" IS NULL
    OR t."rent_starts_on" > sub."min_from"
  );
