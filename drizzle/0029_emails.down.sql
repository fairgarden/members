-- Undoes 0029_emails.sql. What anybody was still to be sent an email about they
-- are not: each of those is on a page of theirs all the same. Of a notice to
-- every member, procedure asks again, and an earlier version of this service
-- says that it knows of none. The language that members read is the id
-- service's to say, and is asked again as they sign in.
ALTER TABLE "members_members" DROP COLUMN "locale";
--> statement-breakpoint
DROP TABLE "members_notices";
--> statement-breakpoint
DROP TABLE "members_emails";
