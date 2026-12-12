import { bigint, foreignKey, index, jsonb, pgTable, primaryKey, text, timestamp } from 'drizzle-orm/pg-core'
import { revisionTable } from '@fairgarden/policy/drizzle'

/**
 * The members database. `pnpm db:generate` writes the next migration into
 * drizzle/ from this. Tables are prefixed `members_` so this can share a
 * database with the id service. Free of other imports: drizzle-kit loads it
 * on its own.
 *
 * Every row belongs to a tenant: the hostname of the site it was made on. It
 * leads every primary key and every index that finds a tenant's rows, so one
 * tenant's lookups never touch another's, and a member is unique per site.
 */

/** The tenant a row belongs to: its site's hostname, lowercase. */
const tenant = () => text('tenant').notNull()

/**
 * A member, keyed by the `sub` the id service gives them. The id service
 * keeps who they are; this keeps what membership means here, and whatever
 * they choose to tell the community.
 */
export const members = pgTable(
  'members_members',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    /**
     * As of their last sign-in, for showing; the id service owns it. Joining
     * takes a verified one, so every member has it but one let in without by an
     * organization's own OPA server, which decides alone.
     */
    email: text('email'),
    name: text('name'),
    nickname: text('nickname'),
    /**
     * No longer read or written: the id service keeps how to address someone.
     * Still here for the release before this one, which reads it and may be
     * rolled back to; the next release can drop it.
     */
    pronouns: text('pronouns'),
    bio: text('bio'),
    /**
     * What policy admitted them as, then whatever the organisation sets; never
     * the member.
     */
    status: text('status').$type<'probationary' | 'active' | 'lapsed' | 'suspended'>().notNull().default('active'),
    roles: jsonb('roles').$type<string[]>().notNull().default([]),
    /** The member whose referral they joined with, if any. */
    referredBy: text('referred_by'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] })]
)

/**
 * A member vouching for someone who wants to join: a link, used once. Whether
 * it counts is the policy's to say, when they ask to join.
 */
export const referrals = pgTable(
  'members_referrals',
  {
    tenant: tenant(),
    /** The code in the link. */
    id: text('id').notNull(),
    referrer: text('referrer').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
    /** Who joined with it. */
    usedBy: text('used_by'),
    usedAt: timestamp('used_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    // The tenant is part of the reference: a referral is from a member of its own site.
    foreignKey({
      name: 'members_referrals_referrer_fk',
      columns: [table.tenant, table.referrer],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_referrals_referrer').on(table.tenant, table.referrer, table.createdAt.desc()),
  ]
)

/**
 * Every decision about what leaves this service, as Open Policy Agent logs
 * its own, for audits: `@fairgarden/policy`'s decision log, with the tenant
 * it was made for, which the decision's input names.
 */
export const policyDecisions = pgTable(
  'members_policy_decisions',
  {
    tenant: tenant(),
    /** The entry's `decision_id`. */
    id: text('id').notNull(),
    path: text('path').notNull(),
    /** Whose decision it was: `input.user.name`. */
    subject: text('subject'),
    input: jsonb('input'),
    result: jsonb('result'),
    error: text('error'),
    labels: jsonb('labels').$type<Record<string, string>>().notNull(),
    erased: jsonb('erased').$type<string[]>(),
    evaluationNs: bigint('evaluation_ns', { mode: 'number' }).notNull(),
    decidedAt: timestamp('decided_at', { withTimezone: true }).notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    index('members_policy_decisions_subject').on(table.tenant, table.subject, table.decidedAt.desc()),
    // For forgetting what is past its retention, whichever tenant it belongs to.
    index('members_policy_decisions_decided_at').on(table.decidedAt),
  ]
)

/** Every revision of the organization's policy this service has run, so each decision can be read beside its rules. */
export const policyRevisions = revisionTable('members_policy_revisions')
