-- Undoes 0010_applications.sql. What anybody answered on the organization's
-- application is forgotten: whoever is waiting to join goes on waiting, and is
-- asked it again by the release after. So is a change to the application that
-- somebody had not sent to procedure yet.
DROP TABLE "members_form_drafts";
--> statement-breakpoint
DROP TABLE "members_answers";
