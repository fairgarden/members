-- Undoes 0022_committees.sql. Who is on a committee now stays, as what each
-- member is to the organization says it in words; since when, how they came
-- to it, who asks to be on one, and what meetings said of any is lost. A
-- service that holds meetings has to say it again.
ALTER TABLE "members_changes" DROP COLUMN "meeting";
--> statement-breakpoint
DROP TABLE "members_committee_asks";
--> statement-breakpoint
DROP TABLE "members_committee_results";
--> statement-breakpoint
DROP TABLE "members_committee_steps";
--> statement-breakpoint
DROP TABLE "members_committees";
