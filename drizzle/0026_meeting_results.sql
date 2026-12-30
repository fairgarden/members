CREATE TABLE "members_meeting_results" (
	"tenant" text NOT NULL,
	"uid" text NOT NULL,
	"revision" integer NOT NULL,
	"action" text NOT NULL,
	"values" jsonb NOT NULL,
	"vote" jsonb,
	"meeting" jsonb NOT NULL,
	"approved" boolean NOT NULL,
	"answer" jsonb NOT NULL,
	"done" jsonb,
	"told_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_meeting_results_tenant_uid_pk" PRIMARY KEY("tenant","uid")
);
--> statement-breakpoint
ALTER TABLE "members_changes" ALTER COLUMN "status_before" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "held_until" date;--> statement-breakpoint
ALTER TABLE "members_changes" ADD COLUMN "until" date;--> statement-breakpoint
CREATE INDEX "members_meeting_results_told_at" ON "members_meeting_results" USING btree ("told_at");