-- Undoes 0026_meeting_results.sql. What was done for a meeting stays done, and
-- can't be put right by it any more. A membership that was on hold for a time
-- is on hold until somebody changes that, and of whoever a meeting accepted the
-- record says that nothing of their status changed.
UPDATE "members_changes" SET "status_before" = "status" WHERE "status_before" IS NULL;
--> statement-breakpoint
ALTER TABLE "members_changes" ALTER COLUMN "status_before" SET NOT NULL;
--> statement-breakpoint
ALTER TABLE "members_changes" DROP COLUMN "until";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "held_until";
--> statement-breakpoint
DROP TABLE "members_meeting_results";
