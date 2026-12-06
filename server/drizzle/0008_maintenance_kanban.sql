CREATE TYPE "public"."maintenance_status" AS ENUM('todo', 'in_progress', 'done');--> statement-breakpoint
ALTER TABLE "maintenance_reports" ADD COLUMN "status" "maintenance_status" DEFAULT 'todo' NOT NULL;--> statement-breakpoint
ALTER TABLE "maintenance_reports" ADD COLUMN "category" varchar(40) DEFAULT 'general' NOT NULL;--> statement-breakpoint
ALTER TABLE "maintenance_reports" ADD COLUMN "board_order" integer DEFAULT 0 NOT NULL;
