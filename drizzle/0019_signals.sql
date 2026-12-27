CREATE TABLE "members_people" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"told" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"forget_at" timestamp with time zone,
	CONSTRAINT "members_people_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE TABLE "members_revocations" (
	"tenant" text NOT NULL,
	"kind" text NOT NULL,
	"id" text NOT NULL,
	"before" timestamp with time zone,
	"until" timestamp with time zone NOT NULL,
	CONSTRAINT "members_revocations_tenant_kind_id_pk" PRIMARY KEY("tenant","kind","id")
);
--> statement-breakpoint
CREATE TABLE "members_signals" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"jti" text NOT NULL,
	"attempts" integer DEFAULT 0 NOT NULL,
	"next_at" timestamp with time zone NOT NULL,
	"expires_at" timestamp with time zone NOT NULL,
	CONSTRAINT "members_signals_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE INDEX "members_people_forget" ON "members_people" USING btree ("tenant","forget_at") WHERE "members_people"."forget_at" is not null;--> statement-breakpoint
CREATE INDEX "members_revocations_until" ON "members_revocations" USING btree ("tenant","until");--> statement-breakpoint
CREATE INDEX "members_signals_next" ON "members_signals" USING btree ("tenant","next_at");