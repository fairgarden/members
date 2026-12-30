CREATE TABLE "members_position_sites" (
	"tenant" text PRIMARY KEY NOT NULL,
	"handed_over_at" timestamp with time zone,
	"asked_at" timestamp with time zone,
	"next_at" timestamp with time zone DEFAULT now() NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "positions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "positions_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "members_roll" ADD COLUMN "positions" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "members_signals" ADD COLUMN "taken" jsonb DEFAULT '[]'::jsonb NOT NULL;