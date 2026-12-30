-- Undoes 0023_positions.sql. What each member is to the organization stays, as
-- it says so in words; which of it the id service keeps, since when, and that
-- it was told who held what before, is lost. It is told that once, ever, so
-- whatever changes there after this is not heard of here.
DROP TABLE "members_position_sites";
--> statement-breakpoint
ALTER TABLE "members_signals" DROP COLUMN "taken";
--> statement-breakpoint
ALTER TABLE "members_roll" DROP COLUMN "positions";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "positions_at";
--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "positions";
