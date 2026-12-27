ALTER TABLE "members_applications" ADD COLUMN "told_id_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "shows_work" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "told_id_at" timestamp with time zone;