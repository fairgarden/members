-- Undoes 0012_turned-down.sql. Whoever was turned down is nobody waiting: the
-- release before would show them as if they were. They can ask again.
DELETE FROM "members_applications" WHERE "declined_at" IS NOT NULL;
--> statement-breakpoint
ALTER TABLE "members_applications" DROP COLUMN "declined_at";
