-- Undoes 0013_profiles.sql. What members said they can help with and the rest
-- is forgotten, and so is what they chose to show the others, of their
-- membership and from their account: the release before shows nobody any of it.
DROP INDEX "members_members_id";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "shows_since";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "shows_roles";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "ways";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "notice";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "skills";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "shown_phone";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "shown_email";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "id";
