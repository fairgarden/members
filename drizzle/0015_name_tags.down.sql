-- Undoes 0015_name_tags.sql. Usernames, who says that they met a member, and
-- who is friends with whom are forgotten: the release before knows nothing of
-- any. A referral that came of a yes stays.
DROP TABLE "members_friends";
--> statement-breakpoint
DROP TABLE "members_meetings";
--> statement-breakpoint
DROP TABLE "members_usernames";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "username";
