-- Additive only: existing admin/subadmin/operator rows stay valid.
-- Role promotion for username "superadmin" runs in seed/bootstrap after migrate
-- (Postgres cannot use a newly added enum value in the same transaction).
ALTER TYPE "public"."user_role" ADD VALUE IF NOT EXISTS 'super_admin';
