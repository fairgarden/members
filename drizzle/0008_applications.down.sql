-- Undoes 0008_applications.sql. Whoever asked to join and is not a member yet
-- is forgotten, with what was confirmed of them: they ask again of a release
-- that has a place for it.
DROP TABLE "members_applications";
