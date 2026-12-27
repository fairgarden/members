CREATE TABLE "members_hours" (
	"tenant" text NOT NULL,
	"id" uuid NOT NULL,
	"sub" text NOT NULL,
	"day" date NOT NULL,
	"started_at" time,
	"minutes" integer NOT NULL,
	"kind" text NOT NULL,
	"what" text NOT NULL,
	"logged_by" text,
	"asked_by" text,
	"changed_at" timestamp with time zone,
	"struck_at" timestamp with time zone,
	"struck_by" text,
	"struck_because" text,
	"undone" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_hours_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE TABLE "members_hours_asked" (
	"tenant" text NOT NULL,
	"entry" uuid NOT NULL,
	"sub" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	CONSTRAINT "members_hours_asked_tenant_entry_sub_pk" PRIMARY KEY("tenant","entry","sub")
);
--> statement-breakpoint
CREATE TABLE "members_hours_deleted" (
	"tenant" text NOT NULL,
	"id" uuid NOT NULL,
	"deleted_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_hours_deleted_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
ALTER TABLE "members_hours" ADD CONSTRAINT "members_hours_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_hours_asked" ADD CONSTRAINT "members_hours_asked_entry_fk" FOREIGN KEY ("tenant","entry") REFERENCES "public"."members_hours"("tenant","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_hours_asked" ADD CONSTRAINT "members_hours_asked_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_hours_member" ON "members_hours" USING btree ("tenant","sub","day" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "members_hours_day" ON "members_hours" USING btree ("tenant","day");--> statement-breakpoint
CREATE INDEX "members_hours_asked_member" ON "members_hours_asked" USING btree ("tenant","sub","created_at");--> statement-breakpoint
CREATE INDEX "members_hours_asked_created_at" ON "members_hours_asked" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "members_hours_deleted_deleted_at" ON "members_hours_deleted" USING btree ("deleted_at");