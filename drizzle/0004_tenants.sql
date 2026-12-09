-- Every row now belongs to a tenant: the hostname of the site it was made on.
-- Rows made before this have none, and no value would be right for every
-- distribution that runs this migration, so they go: every member, referral
-- and logged decision. The release before this one cannot run against what is
-- left (its inserts name no tenant), so rolling a deployment back past this
-- migration is not supported.
TRUNCATE "members_referrals", "members_members", "members_policy_decisions";
--> statement-breakpoint
ALTER TABLE "members_referrals" DROP CONSTRAINT "members_referrals_referrer_members_members_sub_fk";--> statement-breakpoint
DROP INDEX "members_policy_decisions_subject";--> statement-breakpoint
DROP INDEX "members_referrals_referrer";--> statement-breakpoint
ALTER TABLE "members_members" DROP CONSTRAINT "members_members_pkey";--> statement-breakpoint
ALTER TABLE "members_policy_decisions" DROP CONSTRAINT "members_policy_decisions_pkey";--> statement-breakpoint
ALTER TABLE "members_referrals" DROP CONSTRAINT "members_referrals_pkey";--> statement-breakpoint
ALTER TABLE "members_members" ADD COLUMN "tenant" text NOT NULL;--> statement-breakpoint
ALTER TABLE "members_policy_decisions" ADD COLUMN "tenant" text NOT NULL;--> statement-breakpoint
ALTER TABLE "members_referrals" ADD COLUMN "tenant" text NOT NULL;--> statement-breakpoint
ALTER TABLE "members_members" ADD CONSTRAINT "members_members_tenant_sub_pk" PRIMARY KEY("tenant","sub");--> statement-breakpoint
ALTER TABLE "members_policy_decisions" ADD CONSTRAINT "members_policy_decisions_tenant_id_pk" PRIMARY KEY("tenant","id");--> statement-breakpoint
ALTER TABLE "members_referrals" ADD CONSTRAINT "members_referrals_tenant_id_pk" PRIMARY KEY("tenant","id");--> statement-breakpoint
ALTER TABLE "members_referrals" ADD CONSTRAINT "members_referrals_referrer_fk" FOREIGN KEY ("tenant","referrer") REFERENCES "public"."members_members"("tenant","sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_policy_decisions_subject" ON "members_policy_decisions" USING btree ("tenant","subject","decided_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "members_referrals_referrer" ON "members_referrals" USING btree ("tenant","referrer","created_at" DESC NULLS LAST);
