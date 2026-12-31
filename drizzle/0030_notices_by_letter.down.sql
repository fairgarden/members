-- Undoes 0030_notices_by_letter.sql. A notice that is on its way is still
-- known by its key, and an earlier version of this service waits for it for a
-- day. The day its last letter was mailed is lost, so where that is after the
-- last email, procedure that has yet to ask counts from the email.
ALTER TABLE "members_notices" DROP COLUMN "mailed_on";
--> statement-breakpoint
ALTER TABLE "members_notices" DROP COLUMN "about";
