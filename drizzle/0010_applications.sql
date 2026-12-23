CREATE TABLE "members_answers" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"answers" jsonb NOT NULL,
	"handed_in_at" timestamp with time zone,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_answers_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE TABLE "members_form_drafts" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"parts" jsonb NOT NULL,
	"draft" text,
	"resource_version" text,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_form_drafts_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE INDEX "members_answers_updated_at" ON "members_answers" USING btree ("updated_at");