CREATE TABLE "members_committee_asks" (
	"tenant" text NOT NULL,
	"committee" uuid NOT NULL,
	"sub" text NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	"declined_at" timestamp with time zone,
	CONSTRAINT "members_committee_asks_tenant_committee_sub_pk" PRIMARY KEY("tenant","committee","sub")
);
--> statement-breakpoint
CREATE TABLE "members_committee_results" (
	"tenant" text NOT NULL,
	"uid" text NOT NULL,
	"revision" integer NOT NULL,
	"committee" uuid NOT NULL,
	"meeting" jsonb NOT NULL,
	"joined" jsonb NOT NULL,
	"left" jsonb NOT NULL,
	"told_at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "members_committee_results_tenant_uid_pk" PRIMARY KEY("tenant","uid")
);
--> statement-breakpoint
CREATE TABLE "members_committee_steps" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"committee" uuid NOT NULL,
	"sub" text NOT NULL,
	"is_on" boolean NOT NULL,
	"how" text NOT NULL,
	"changed_by" text,
	"result" text,
	"day" date,
	"at" timestamp with time zone DEFAULT clock_timestamp() NOT NULL,
	CONSTRAINT "members_committee_steps_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE TABLE "members_committees" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"goes_by" text NOT NULL,
	"name" text NOT NULL,
	"said_at" timestamp with time zone,
	"created_by" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_committees_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
ALTER TABLE "members_changes" ADD COLUMN "meeting" jsonb;--> statement-breakpoint
ALTER TABLE "members_committee_asks" ADD CONSTRAINT "members_committee_asks_committee_fk" FOREIGN KEY ("tenant","committee") REFERENCES "public"."members_committees"("tenant","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_committee_asks" ADD CONSTRAINT "members_committee_asks_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_committee_results" ADD CONSTRAINT "members_committee_results_committee_fk" FOREIGN KEY ("tenant","committee") REFERENCES "public"."members_committees"("tenant","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_committee_steps" ADD CONSTRAINT "members_committee_steps_committee_fk" FOREIGN KEY ("tenant","committee") REFERENCES "public"."members_committees"("tenant","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_committee_steps" ADD CONSTRAINT "members_committee_steps_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_committee_asks_member" ON "members_committee_asks" USING btree ("tenant","sub");--> statement-breakpoint
CREATE INDEX "members_committee_steps_member" ON "members_committee_steps" USING btree ("tenant","sub");--> statement-breakpoint
CREATE INDEX "members_committee_steps_result" ON "members_committee_steps" USING btree ("tenant","result");--> statement-breakpoint
CREATE UNIQUE INDEX "members_committees_goes_by" ON "members_committees" USING btree ("tenant","goes_by");