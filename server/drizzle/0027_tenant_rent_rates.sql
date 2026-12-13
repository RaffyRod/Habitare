CREATE TABLE IF NOT EXISTS "tenant_rent_rates" (
  "id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
  "tenant_id" uuid NOT NULL REFERENCES "tenants"("id") ON DELETE CASCADE,
  "amount" numeric(12, 2) NOT NULL,
  "effective_from" date NOT NULL,
  "created_at" timestamp with time zone DEFAULT now() NOT NULL,
  "created_by_user_id" uuid
);

CREATE UNIQUE INDEX IF NOT EXISTS "tenant_rent_rates_tenant_effective_uidx"
  ON "tenant_rent_rates" ("tenant_id", "effective_from");

CREATE INDEX IF NOT EXISTS "tenant_rent_rates_tenant_idx"
  ON "tenant_rent_rates" ("tenant_id");

INSERT INTO "tenant_rent_rates" ("tenant_id", "amount", "effective_from", "created_at")
SELECT
  t."id",
  t."rent_amount",
  COALESCE(t."rent_starts_on", (t."created_at" AT TIME ZONE 'UTC')::date),
  now()
FROM "tenants" t
WHERE NOT EXISTS (
  SELECT 1
  FROM "tenant_rent_rates" r
  WHERE r."tenant_id" = t."id"
);
