-- Undoes 0019_signals.sql. Whatever was over before its time is not any more:
-- a copy of the cookie of a session that somebody signed out of, or that the id
-- service ended, is good again until it ends by itself. What members share is
-- in their own rows, as it was last told, and stays; of anybody else it is what
-- their session says, as before. What procedure has yet to be told it is not.
DROP TABLE "members_signals";
--> statement-breakpoint
DROP TABLE "members_revocations";
--> statement-breakpoint
DROP TABLE "members_people";
