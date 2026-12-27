-- Undoes 0017_home.sql. Which members show the others what they volunteer for
-- is forgotten, and so nobody does; and of whom the id service was told, which
-- is then told of them again.
ALTER TABLE "members_members" DROP COLUMN "told_id_at";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "shows_work";
--> statement-breakpoint
ALTER TABLE "members_applications" DROP COLUMN "told_id_at";
