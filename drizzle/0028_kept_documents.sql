CREATE TABLE "members_kept_documents" (
	"tenant" text NOT NULL,
	"revision" text NOT NULL,
	"whole" "bytea" NOT NULL,
	"asked_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "members_kept_documents_tenant_revision_pk" PRIMARY KEY("tenant","revision")
);
