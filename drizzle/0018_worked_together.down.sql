-- Undoes 0018_worked_together.sql. Of entries that came of saying yes to
-- another member's, which one that was is forgotten: each is there by itself.
ALTER TABLE "members_hours" DROP COLUMN "asked_about";
