-- Undoes 0014_volunteer_hours.sql. Every hour members logged is forgotten, and
-- so is whom they asked whether they were there: the release before knows
-- nothing of either.
DROP TABLE "members_hours_deleted";
--> statement-breakpoint
DROP TABLE "members_hours_asked";
--> statement-breakpoint
DROP TABLE "members_hours";
