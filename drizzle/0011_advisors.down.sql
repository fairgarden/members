-- Undoes 0011_advisors.sql. Whoever advised an organization is nothing to it
-- until the release after invites them again: they never were a member. An
-- organization being set up by somebody who is not of it has them on its list
-- once they say again whether it has members already.
ALTER TABLE "members_organizations" DROP COLUMN "advises";
--> statement-breakpoint
DROP TABLE "members_advisors";
