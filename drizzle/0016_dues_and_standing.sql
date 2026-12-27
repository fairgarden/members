CREATE TABLE "members_dues" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"year" integer NOT NULL,
	"nth" integer NOT NULL,
	"months" jsonb,
	"state" text NOT NULL,
	"amount" text,
	"thousandths" bigint,
	"currency" text,
	"day" date,
	"how" text,
	"way" jsonb,
	"recorded_by" text NOT NULL,
	"recorded_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_dues_tenant_sub_year_nth_pk" PRIMARY KEY("tenant","sub","year","nth")
);
--> statement-breakpoint
CREATE TABLE "members_dues_asked" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"year" integer NOT NULL,
	"words" text NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_dues_asked_tenant_sub_year_pk" PRIMARY KEY("tenant","sub","year")
);
--> statement-breakpoint
CREATE TABLE "members_dues_ways" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"year" integer NOT NULL,
	"way" text NOT NULL,
	"kept" jsonb NOT NULL,
	"picked_by" text NOT NULL,
	"picked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_dues_ways_tenant_sub_year_pk" PRIMARY KEY("tenant","sub","year")
);
--> statement-breakpoint
CREATE TABLE "members_changes" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sub" text NOT NULL,
	"status_before" text NOT NULL,
	"status" text NOT NULL,
	"roles_before" jsonb NOT NULL,
	"roles" jsonb NOT NULL,
	"because" text,
	"through" text DEFAULT 'member' NOT NULL,
	"changed_by" text,
	"changed_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_changes_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE TABLE "members_reminders" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sub" text NOT NULL,
	"about" text NOT NULL,
	"year" integer NOT NULL,
	"words" text NOT NULL,
	"line" text,
	"sent_by" text NOT NULL,
	"sent_at" timestamp with time zone DEFAULT now() NOT NULL,
	"put_away_at" timestamp with time zone,
	CONSTRAINT "members_reminders_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
ALTER TABLE "members_dues" ADD CONSTRAINT "members_dues_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_dues_asked" ADD CONSTRAINT "members_dues_asked_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_dues_ways" ADD CONSTRAINT "members_dues_ways_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_changes" ADD CONSTRAINT "members_changes_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_reminders" ADD CONSTRAINT "members_reminders_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_dues_year" ON "members_dues" USING btree ("tenant","year");--> statement-breakpoint
CREATE INDEX "members_changes_member" ON "members_changes" USING btree ("tenant","sub","changed_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "members_reminders_member" ON "members_reminders" USING btree ("tenant","sub","about","sent_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "members_reminders_sent_at" ON "members_reminders" USING btree ("sent_at");