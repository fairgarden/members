-- Undoes 0016_dues_and_standing.sql. What was recorded of dues, how each
-- member pays them, who asked for another arrangement, what changed of
-- anybody's status and roles, and every reminder are forgotten: the release
-- before knows nothing of any. What a member is now stays as it is.
DROP TABLE "members_reminders";
--> statement-breakpoint
DROP TABLE "members_changes";
--> statement-breakpoint
DROP TABLE "members_dues_asked";
--> statement-breakpoint
DROP TABLE "members_dues_ways";
--> statement-breakpoint
DROP TABLE "members_dues";
