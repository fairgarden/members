CREATE TABLE "members_availability" (
	"tenant" text NOT NULL,
	"sub" text NOT NULL,
	"usual" jsonb NOT NULL,
	"times" jsonb NOT NULL,
	"purposes" jsonb NOT NULL,
	"said_at" timestamp with time zone DEFAULT now() NOT NULL,
	"looked_over_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_availability_tenant_sub_pk" PRIMARY KEY("tenant","sub")
);
--> statement-breakpoint
CREATE TABLE "members_availability_asked_about" (
	"tenant" text NOT NULL,
	"question" uuid NOT NULL,
	"sub" text NOT NULL,
	"said_at" timestamp with time zone,
	CONSTRAINT "members_availability_asked_about_tenant_question_sub_pk" PRIMARY KEY("tenant","question","sub")
);
--> statement-breakpoint
CREATE TABLE "members_availability_questions" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"service" text NOT NULL,
	"purpose" text NOT NULL,
	"minutes" integer NOT NULL,
	"of" integer NOT NULL,
	"answered" integer NOT NULL,
	"map" jsonb,
	"told_as" uuid,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_availability_questions_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
ALTER TABLE "members_availability" ADD CONSTRAINT "members_availability_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_availability_asked_about" ADD CONSTRAINT "members_availability_asked_about_question_fk" FOREIGN KEY ("tenant","question") REFERENCES "public"."members_availability_questions"("tenant","id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_availability_asked_about" ADD CONSTRAINT "members_availability_asked_about_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_availability_asked_about_member" ON "members_availability_asked_about" USING btree ("tenant","sub");--> statement-breakpoint
CREATE INDEX "members_availability_questions_tenant_asked_at" ON "members_availability_questions" USING btree ("tenant","asked_at");--> statement-breakpoint
CREATE INDEX "members_availability_questions_asked_at" ON "members_availability_questions" USING btree ("asked_at");