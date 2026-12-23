CREATE TABLE "members_applications" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"email" text NOT NULL,
	"name" text,
	"referred_by" text,
	"confirmed" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"applied_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_applications_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE INDEX "members_applications_updated_at" ON "members_applications" USING btree ("updated_at");