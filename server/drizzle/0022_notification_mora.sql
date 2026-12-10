-- Mora notifications: kind + statuses + audit columns + config percent.
ALTER TYPE "public"."notification_kind" ADD VALUE IF NOT EXISTS 'mora';--> statement-breakpoint
ALTER TYPE "public"."notification_status" ADD VALUE IF NOT EXISTS 'cobrada';--> statement-breakpoint
ALTER TYPE "public"."notification_status" ADD VALUE IF NOT EXISTS 'desestimada';--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "status_changed_by_user_id" uuid;--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "status_changed_by_username" varchar(64);--> statement-breakpoint
ALTER TABLE "notifications" ADD COLUMN IF NOT EXISTS "status_changed_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "notifications" ADD CONSTRAINT "notifications_status_changed_by_user_id_users_id_fk" FOREIGN KEY ("status_changed_by_user_id") REFERENCES "public"."users"("id") ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "app_settings" ADD COLUMN IF NOT EXISTS "mora_percent" numeric(6, 2) DEFAULT '5' NOT NULL;
