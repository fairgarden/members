CREATE TABLE "members_advisors" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"name" text NOT NULL,
	"email" text,
	"organization" text,
	"sub" text,
	"invited_at" timestamp with time zone,
	"since" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_advisors_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
ALTER TABLE "members_organizations" ADD COLUMN "advises" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX "members_advisors_email" ON "members_advisors" USING btree ("tenant","email");--> statement-breakpoint
CREATE UNIQUE INDEX "members_advisors_sub" ON "members_advisors" USING btree ("tenant","sub");