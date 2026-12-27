ALTER TABLE "members_members" ADD COLUMN "id" uuid DEFAULT gen_random_uuid() NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "shown_email" text;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "shown_phone" text;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "skills" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "notice" text;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "ways" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "shows_roles" boolean DEFAULT false NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "shows_since" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "members_members_id" ON "members_members" USING btree ("tenant","id");