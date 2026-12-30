CREATE TABLE "members_emails" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sub" text NOT NULL,
	"about" jsonb NOT NULL,
	"preview" boolean DEFAULT false NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "members_emails_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE TABLE "members_notices" (
	"tenant" text NOT NULL,
	"key" text NOT NULL,
	"preview" boolean DEFAULT false NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"says" jsonb,
	"accounts" jsonb,
	"recipients" integer NOT NULL,
	"without" integer DEFAULT 0 NOT NULL,
	"handed" jsonb,
	"taken_at" timestamp with time zone DEFAULT now() NOT NULL,
	"done_at" timestamp with time zone,
	"reached" integer,
	CONSTRAINT "members_notices_tenant_key_preview_pk" PRIMARY KEY("tenant","key","preview")
);
--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "locale" text;--> statement-breakpoint
CREATE INDEX "members_emails_next" ON "members_emails" USING btree ("tenant","next_at");