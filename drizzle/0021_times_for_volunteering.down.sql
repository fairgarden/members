-- Undoes 0021_times_for_volunteering.sql. Whoever had other times for
-- volunteering than for meetings has those they have for meetings for both,
-- and is asked nothing.
ALTER TABLE "members_availability" DROP COLUMN "volunteering_said_at";
--> statement-breakpoint
ALTER TABLE "members_availability" DROP COLUMN "volunteering";
