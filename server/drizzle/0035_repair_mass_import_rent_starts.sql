-- Mass reseed on 2026-12-06 pinned occupancy to created_at and dropped long-term
-- residents out of Nov «Falta por cobrar» / Cobros while receipts were unpaid.
-- Pull those starts back to 2026-01-01 (residential A–E only; skip QA Z* units).
UPDATE "tenants" AS t
SET "rent_starts_on" = DATE '2026-01-01'
WHERE t."is_active" = true
  AND t."section" ~ '^[A-Ea-e]$'
  AND t."apartment" !~* '^z'
  AND t."rent_starts_on" IS NOT NULL
  AND t."rent_starts_on" >= DATE '2026-12-01'
  AND t."rent_starts_on" = (t."created_at" AT TIME ZONE 'UTC')::date;

-- Contabilidad amount history: ensure a rate exists on/before occupancy start
-- so months between rent_starts_on and a later adjust-rate still resolve.
INSERT INTO "tenant_rent_rates" ("tenant_id", "amount", "effective_from", "created_at")
SELECT
  t."id",
  t."rent_amount",
  t."rent_starts_on",
  now()
FROM "tenants" t
WHERE t."is_active" = true
  AND t."rent_starts_on" IS NOT NULL
  AND NOT EXISTS (
    SELECT 1
    FROM "tenant_rent_rates" r
    WHERE r."tenant_id" = t."id"
      AND r."effective_from" <= t."rent_starts_on"
  )
ON CONFLICT DO NOTHING;
