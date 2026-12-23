-- Undoes 0009_setting_up.sql. Who was invited and has not signed in yet is
-- forgotten, so somebody has to let them in by asking to join. Whoever has is
-- a member all the same.
DROP TABLE "members_roll";
--> statement-breakpoint
DROP TABLE "members_organizations";
