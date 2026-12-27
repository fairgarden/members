CREATE TABLE "members_friends" (
	"tenant" text NOT NULL,
	"asker" text NOT NULL,
	"asked" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"since" timestamp with time zone,
	CONSTRAINT "members_friends_tenant_asker_asked_pk" PRIMARY KEY("tenant","asker","asked")
);
--> statement-breakpoint
CREATE TABLE "members_meetings" (
	"tenant" text NOT NULL,
	"id" uuid DEFAULT gen_random_uuid() NOT NULL,
	"sub" text NOT NULL,
	"name" text,
	"member" text NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"answered_at" timestamp with time zone,
	"confirmed_at" timestamp with time zone,
	"taken_back_at" timestamp with time zone,
	"joined_as" text,
	CONSTRAINT "members_meetings_tenant_id_pk" PRIMARY KEY("tenant","id")
);
--> statement-breakpoint
CREATE TABLE "members_usernames" (
	"tenant" text NOT NULL,
	"username" text NOT NULL,
	"sub" text NOT NULL,
	CONSTRAINT "members_usernames_tenant_username_pk" PRIMARY KEY("tenant","username")
);
--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "username" text;--> statement-breakpoint
ALTER TABLE "members_friends" ADD CONSTRAINT "members_friends_asker_fk" FOREIGN KEY ("tenant","asker") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_friends" ADD CONSTRAINT "members_friends_asked_fk" FOREIGN KEY ("tenant","asked") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_meetings" ADD CONSTRAINT "members_meetings_member_fk" FOREIGN KEY ("tenant","member") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_meetings" ADD CONSTRAINT "members_meetings_joined_as_fk" FOREIGN KEY ("tenant","joined_as") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "members_usernames" ADD CONSTRAINT "members_usernames_member_fk" FOREIGN KEY ("tenant","sub") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_friends_asked" ON "members_friends" USING btree ("tenant","asked");--> statement-breakpoint
CREATE INDEX "members_friends_created_at" ON "members_friends" USING btree ("created_at");--> statement-breakpoint
CREATE UNIQUE INDEX "members_meetings_pair" ON "members_meetings" USING btree ("tenant","sub","member");--> statement-breakpoint
CREATE INDEX "members_meetings_member" ON "members_meetings" USING btree ("tenant","member","created_at");--> statement-breakpoint
CREATE INDEX "members_meetings_created_at" ON "members_meetings" USING btree ("created_at");--> statement-breakpoint
CREATE INDEX "members_usernames_member" ON "members_usernames" USING btree ("tenant","sub");