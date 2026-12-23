CREATE TABLE "members_organizations" (
	"tenant" text PRIMARY KEY NOT NULL,
	"organizer" text NOT NULL,
	"kind" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"set_up_at" timestamp with time zone
);
--> statement-breakpoint
CREATE TABLE "members_roll" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"roles" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"status" text DEFAULT 'active' NOT NULL,
	"since" timestamp with time zone,
	"invited_at" timestamp with time zone,
	"claimed_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_roll_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE UNIQUE INDEX "members_roll_email" ON "members_roll" USING btree ("tenant","email");--> statement-breakpoint
CREATE UNIQUE INDEX "members_roll_claimed_by" ON "members_roll" USING btree ("tenant","claimed_by");