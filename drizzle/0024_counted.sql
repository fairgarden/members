ALTER TABLE "members_availability_questions" ADD COLUMN "counted" jsonb;--> statement-breakpoint
ALTER TABLE "members_availability" DROP COLUMN "said_at";--> statement-breakpoint
ALTER TABLE "members_availability" DROP COLUMN "volunteering_said_at";--> statement-breakpoint
ALTER TABLE "members_availability_asked_about" DROP COLUMN "said_at";