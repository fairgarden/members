-- Undoes 0020_availability.sql. When each member is usually free is forgotten,
-- and they would have to say it again. So is which service asked how many are
-- free when, and whom it was about.
DROP TABLE "members_availability_asked_about";
--> statement-breakpoint
DROP TABLE "members_availability_questions";
--> statement-breakpoint
DROP TABLE "members_availability";
