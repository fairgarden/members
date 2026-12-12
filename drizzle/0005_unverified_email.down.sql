-- Undoes 0005_unverified_email.sql. A member who never shared a verified
-- address has none to put back, so theirs is blank.
UPDATE "members_members" SET "email" = '' WHERE "email" IS NULL;--> statement-breakpoint
ALTER TABLE "members_members" ALTER COLUMN "email" SET NOT NULL;
