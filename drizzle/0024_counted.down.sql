-- Undoes 0024_counted.sql. Who was in the maps that still hold, and what each
-- of them said, is lost: a map holds for a week at most, and until then none
-- of these can be held against another. So they are deleted with it, and what
-- is asked next is counted anew. When somebody first said their times is not
-- known any more: that is taken to be when they last looked them over.
UPDATE "members_availability_questions" SET "map" = NULL;
--> statement-breakpoint
ALTER TABLE "members_availability_questions" DROP COLUMN "counted";
--> statement-breakpoint
ALTER TABLE "members_availability_asked_about" ADD COLUMN "said_at" timestamp with time zone;
--> statement-breakpoint
ALTER TABLE "members_availability" ADD COLUMN "said_at" timestamp with time zone DEFAULT now() NOT NULL;
--> statement-breakpoint
ALTER TABLE "members_availability" ADD COLUMN "volunteering_said_at" timestamp with time zone;
--> statement-breakpoint
UPDATE "members_availability" SET "said_at" = "looked_over_at", "volunteering_said_at" = CASE WHEN "volunteering" IS NULL THEN NULL ELSE "looked_over_at" + interval '1 millisecond' END;
