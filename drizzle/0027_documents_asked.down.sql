-- Undoes 0027_documents_asked.sql. What a meeting decided is held against the
-- documents that are in force by then, as it is put right.
ALTER TABLE "members_meeting_results" DROP COLUMN "documents";
