-- Widen receipt number; rewrite to SITE/SECTION-APT/SEQYEAR; enforce global uniqueness.
ALTER TABLE "receipts" ALTER COLUMN "number" SET DATA TYPE varchar(48);--> statement-breakpoint

WITH ordered AS (
  SELECT
    r.id,
    t.section,
    t.apartment,
    ROW_NUMBER() OVER (
      PARTITION BY r.tenant_id
      ORDER BY r.created_at ASC, r.id ASC
    ) AS seq
  FROM "receipts" r
  INNER JOIN "tenants" t ON t.id = r.tenant_id
)
UPDATE "receipts" r
SET "number" = (
  SELECT
    'MR/' ||
    COALESCE(NULLIF(UPPER(REGEXP_REPLACE(o.section, '[^A-Za-z0-9]', '', 'g')), ''), 'X') ||
    '-' ||
    COALESCE(NULLIF(UPPER(REGEXP_REPLACE(o.apartment, '[^A-Za-z0-9]', '', 'g')), ''), 'X') ||
    '/' ||
    LPAD(o.seq::text, 3, '0') ||
    to_char(r.issue_date, 'YYYY')
  FROM ordered o
  WHERE o.id = r.id
);--> statement-breakpoint

DROP INDEX IF EXISTS "receipts_tenant_number_uidx";--> statement-breakpoint
CREATE UNIQUE INDEX IF NOT EXISTS "receipts_number_uidx" ON "receipts" ("number");
