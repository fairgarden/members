CREATE TABLE "members_client_keys" (
	"tenant" text NOT NULL,
	"kid" text NOT NULL,
	"sealed" text NOT NULL,
	"sealed_with" text NOT NULL,
	"due" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_client_keys_tenant_kid_pk" PRIMARY KEY("tenant","kid")
);
--> statement-breakpoint
CREATE TABLE "members_operations" (
	"token" text PRIMARY KEY NOT NULL,
	"operation" text NOT NULL,
	"performed_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE INDEX "members_client_keys_sealed_with" ON "members_client_keys" USING btree ("sealed_with");