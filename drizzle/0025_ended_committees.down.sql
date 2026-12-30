-- Undoes 0025_ended_committees.sql. When a committee was over is not known any
-- more, and nobody is on it all the same: each step says so by itself.
ALTER TABLE "members_committees" DROP COLUMN "ended_at";
