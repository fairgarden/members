-- Undoes 0004_tenants.sql. Written by hand: drizzle-kit only generates forward
-- migrations. Every tenant's rows go first, as they went on the way up: once
-- the tenant is gone, two sites' members could share a `sub`. Like the way up,
-- this is for starting over, not for running the release before it on what is
-- left.
TRUNCATE "members_referrals", "members_members", "members_policy_decisions";
--> statement-breakpoint
ALTER TABLE "members_referrals" DROP CONSTRAINT "members_referrals_referrer_fk";--> statement-breakpoint
DROP INDEX "members_policy_decisions_subject";--> statement-breakpoint
DROP INDEX "members_referrals_referrer";--> statement-breakpoint
ALTER TABLE "members_members" DROP CONSTRAINT "members_members_tenant_sub_pk";--> statement-breakpoint
ALTER TABLE "members_policy_decisions" DROP CONSTRAINT "members_policy_decisions_tenant_id_pk";--> statement-breakpoint
ALTER TABLE "members_referrals" DROP CONSTRAINT "members_referrals_tenant_id_pk";--> statement-breakpoint
ALTER TABLE "members_members" DROP COLUMN "tenant";--> statement-breakpoint
ALTER TABLE "members_policy_decisions" DROP COLUMN "tenant";--> statement-breakpoint
ALTER TABLE "members_referrals" DROP COLUMN "tenant";--> statement-breakpoint
ALTER TABLE "members_members" ADD CONSTRAINT "members_members_pkey" PRIMARY KEY("sub");--> statement-breakpoint
ALTER TABLE "members_policy_decisions" ADD CONSTRAINT "members_policy_decisions_pkey" PRIMARY KEY("id");--> statement-breakpoint
ALTER TABLE "members_referrals" ADD CONSTRAINT "members_referrals_pkey" PRIMARY KEY("id");--> statement-breakpoint
ALTER TABLE "members_referrals" ADD CONSTRAINT "members_referrals_referrer_members_members_sub_fk" FOREIGN KEY ("referrer") REFERENCES "public"."members_members"("sub") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "members_policy_decisions_subject" ON "members_policy_decisions" USING btree ("subject","decided_at" DESC NULLS LAST);--> statement-breakpoint
CREATE INDEX "members_referrals_referrer" ON "members_referrals" USING btree ("referrer","created_at" DESC NULLS LAST);
