import { sql } from 'drizzle-orm'
import { bigint, boolean, customType, date, foreignKey, index, integer, jsonb, pgTable, primaryKey, text, time, timestamp, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { AnswerKind, FormPart } from '@fairgarden/policy/drafting'
import type { Purpose, Stretch, Times, Usual, WeekMap } from './availability-written.ts'
import type { KeptWay } from './dues-ways.ts'
import type { DuesState } from './dues-written.ts'
import type { About } from './emails.ts'
import type { Handed, ToEverybody } from './notices.ts'
import type { HoursKind } from './hours-written.ts'
import type { Notice, Way } from './profile.ts'
import type { ReminderAbout, ReminderWords } from './reminder-written.ts'
import type { RevocationKind } from './revocations.ts'
import type { Claim } from './shared.ts'
import { deliveredPolicyTable, revisionTable } from '@fairgarden/policy/drizzle'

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

const bytes = customType<{ data: Uint8Array; driverData: Buffer }>({
  dataType: () => 'bytea',
  toDriver: (value) => Buffer.from(value.buffer, value.byteOffset, value.byteLength),
})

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
    /** What their page here goes by: random, and says nothing of their account, as `sub` would. */
    id: uuid('id').notNull().defaultRandom(),
    /**
     * As the id service last said, for showing: it owns it. Joining
     * takes a verified one, so every member has it but one an organization's
     * rules let in without, in a release before this.
     */
    email: text('email'),
    name: text('name'),
    /** The name they prefer, which the id service keeps: null where they have none. What they typed here before that is replaced as they next sign in. */
    nickname: text('nickname'),
    /**
     * Their address and their number, where they told the id service that
     * other members may be shown it. As it last said, and gone as soon as they
     * no longer share it.
     */
    shownEmail: text('shown_email'),
    shownPhone: text('shown_phone'),
    /** What the address on their name tag ends in, which the id service makes from the name they prefer: as it last said, and null where they have none, or none that says a name they chose. The ones before it are in `usernames`. */
    username: text('username'),
    /** The language they read, as the id service last said: what they are sent is in it. */
    locale: text('locale'),
    /**
     * No longer read or written: the id service keeps how to address someone.
     * Still here for the release before this one, which reads it and may be
     * rolled back to; the next release can drop it.
     */
    pronouns: text('pronouns'),
    bio: text('bio'),
    /** What they can help with, each in their own words: "Carpentry". */
    skills: jsonb('skills').$type<string[]>().notNull().default([]),
    /** How long before they are to help out they need to know: weeks, about a week, or only that day. */
    notice: text('notice').$type<Notice>(),
    /** How they like to take part, any of them. */
    ways: jsonb('ways').$type<Way[]>().notNull().default([]),
    /**
     * What other members see of their membership beside their name, each only
     * once they say so: what they are to the organization, when they became a
     * member, and what they volunteer for, as it is logged.
     */
    showsRoles: boolean('shows_roles').notNull().default(false),
    showsSince: boolean('shows_since').notNull().default(false),
    showsWork: boolean('shows_work').notNull().default(false),
    /**
     * What the organization's documents say a newcomer is, then whatever the
     * organization sets; never the member.
     */
    status: text('status').$type<'probationary' | 'active' | 'lapsed' | 'suspended'>().notNull().default('active'),
    /** Where a meeting put their membership on hold for a time: the day it is what it was before again. See `holds.ts`. */
    heldUntil: date('held_until', { mode: 'string' }),
    /** All that they are to the organization, by its words: the titles of the positions below, the committees they are on, and nothing else once the id service keeps the positions. */
    roles: jsonb('roles').$type<string[]>().notNull().default([]),
    /** The positions they hold, as the id service last said, which keeps them; and when it was asked, by this service's clock. See `positions.ts`. */
    positions: jsonb('positions').$type<HeldPosition[]>().notNull().default([]),
    positionsAt: timestamp('positions_at', { withTimezone: true }),
    /** The member whose referral they joined with, if any. */
    referredBy: text('referred_by'),
    joinedAt: timestamp('joined_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    /** When the id service was told that they are one, and so may have a username: null until it has answered. See `joining.ts`. */
    toldIdAt: timestamp('told_id_at', { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] }), uniqueIndex('members_members_id').on(table.tenant, table.id)]
)

/** A position somebody holds, as the id service says it. */
export interface HeldPosition {
  id: string
  title: string
  /** `2027-01-12`, or null where nobody said. */
  from: string | null
  until: string | null
  /** The meeting that decided it, if one did. */
  meeting: HeldMeeting | null
}

/**
 * How it stands with the positions of a site, which the id service keeps:
 * whether it was told who held what while that was kept here, which it is once,
 * and when it is asked about everybody again.
 */
export const positionSites = pgTable('members_position_sites', {
  tenant: tenant().primaryKey(),
  handedOverAt: timestamp('handed_over_at', { withTimezone: true }),
  /** When it last said who holds what, of everybody. */
  askedAt: timestamp('asked_at', { withTimezone: true }),
  /** Not before then; while it is being asked, nobody else asks. */
  nextAt: timestamp('next_at', { withTimezone: true }).notNull().defaultNow(),
  /** How many times in a row that came to nothing. */
  attempts: integer('attempts').notNull().default(0),
})

/**
 * When the id service said each thing of somebody, in milliseconds by its own
 * clock, and what it said, where no row of their own has it: null of what it
 * said there is none of, and false for an address that they have yet to prove
 * is theirs.
 */
export type Known = Partial<Record<Claim, { at: number; is?: string | null | false }>>

/**
 * What the id service last said of somebody, and when, so that nothing older
 * takes its place: see `people.ts`. A member's row has what it is, and here is
 * only when. Of anybody else it is for a session of theirs to go by, and gone
 * once none can last that long.
 */
export const people = pgTable(
  'members_people',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    told: jsonb('told').$type<Known>().notNull().default({}),
    /** Null for a member. */
    forgetAt: timestamp('forget_at', { withTimezone: true }),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] }), index('members_people_forget').on(table.tenant, table.forgetAt).where(sql`${table.forgetAt} is not null`)]
)

/**
 * What is over before its time: one session, by its `jti`; those of one
 * sign-in, by its `sid`; or all of somebody's from before a moment, by their
 * `sub`. Each is here for as long as a session it is about could last: see
 * `revocations.ts`.
 */
export const revocations = pgTable(
  'members_revocations',
  {
    tenant: tenant(),
    kind: text('kind').$type<RevocationKind>().notNull(),
    id: text('id').notNull(),
    /** The moment, by the id service's clock: only where it is about all of somebody's. */
    before: timestamp('before', { withTimezone: true }),
    until: timestamp('until', { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.kind, table.id] }), index('members_revocations_until').on(table.tenant, table.until)]
)

/**
 * Whom the other services have yet to be told of, as what they are to the
 * organization has changed: who, and nothing of what. It is gone once each
 * has taken it, and after three days: see `signals.ts`.
 */
export const signals = pgTable(
  'members_signals',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    /** Another each time that something more has changed: only what was sent has been said. */
    jti: text('jti').notNull(),
    /** The services that have taken this one. */
    taken: jsonb('taken').$type<string[]>().notNull().default([]),
    attempts: integer('attempts').notNull().default(0),
    nextAt: timestamp('next_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] }), index('members_signals_next').on(table.tenant, table.nextAt)]
)

/**
 * What somebody has yet to be sent an email about: what it is about, and none
 * of what it says, which is written as it goes. It is gone once the service
 * that delivers email has it, and after three days: see `emails.ts`.
 */
export const emails = pgTable(
  'members_emails',
  {
    tenant: tenant(),
    /** What the service that delivers it knows it by, so that none goes twice. */
    id: uuid('id').notNull().defaultRandom(),
    /** Whom it is for: a member, or somebody who asked to be one. */
    sub: text('sub').notNull(),
    about: jsonb('about').$type<About>().notNull(),
    /** Brought about on a preview, which can share this database with the site: only a preview sends it, as what it leads to is there. */
    preview: boolean('preview').notNull().default(false),
    attempts: integer('attempts').notNull().default(0),
    nextAt: timestamp('next_at', { withTimezone: true }).notNull(),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.id] }), index('members_emails_next').on(table.tenant, table.nextAt)]
)

/**
 * What another service has told every member. Whom it goes to is settled as it
 * is taken, so that it is the same people however often it has to be tried;
 * that, and what it says, is gone once the service that delivers email has it.
 * See `notices.ts`.
 */
export const notices = pgTable(
  'members_notices',
  {
    tenant: tenant(),
    /** What the service that gave it knows it by. */
    key: text('key').notNull(),
    /** What that is of, as it has it: a later one of the same is in place of this one. */
    about: text('about'),
    preview: boolean('preview').notNull().default(false),
    /** What the service that delivers email knows it by: asked for again once it has got to nobody, it is another. */
    id: uuid('id').notNull().defaultRandom(),
    says: jsonb('says').$type<ToEverybody>(),
    /** Whom it goes to, by the language they read it in. */
    accounts: jsonb('accounts').$type<Record<string, string[]>>(),
    /** How many that is. */
    recipients: integer('recipients').notNull(),
    /** How many members there are besides, who have no account, and so nowhere it could go. */
    without: integer('without').notNull().default(0),
    /** What the service that delivers email has each part of it as, once that has the first; and how many that is for. */
    handed: jsonb('handed').$type<Handed[]>(),
    takenAt: timestamp('taken_at', { withTimezone: true }).notNull().defaultNow(),
    /** When it had been sent to everybody that it could be: when the last email went. */
    doneAt: timestamp('done_at', { withTimezone: true }),
    /** The day the last letter was mailed, to those who have theirs on paper, as whoever mailed it says. */
    mailedOn: date('mailed_on', { mode: 'string' }),
    /** How many that was. */
    reached: integer('reached'),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.key, table.preview] })]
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
 * Every username this service was told a member goes by, the one in use among
 * them: a tag that was made before their name changed still leads to them.
 * The id service never gives one to anybody else.
 */
export const usernames = pgTable(
  'members_usernames',
  {
    tenant: tenant(),
    /** As an address is read, however it was typed: see `username.ts`. */
    username: text('username').notNull(),
    sub: text('sub').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.username] }),
    foreignKey({
      name: 'members_usernames_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_usernames_member').on(table.tenant, table.sub),
  ]
)

/**
 * Members whom somebody who is new here says they met, from the address on a
 * name tag. The member is asked, and a yes is their referral. Which answer it
 * was is only ever told where it was yes. One that is not confirmed counts for
 * nothing, and is forgotten after 60 days: not before, even where it was taken
 * back, or the same member could be asked again and again.
 */
export const meetings = pgTable(
  'members_meetings',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    /** Whoever says so, by their `sub`: no member yet as they did. */
    sub: text('sub').notNull(),
    /** What they go by, as the id service last said; nothing once it is taken back. */
    name: text('name'),
    /** The member they name. */
    member: text('member').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    /** Set with a yes. */
    confirmedAt: timestamp('confirmed_at', { withTimezone: true }),
    /** They said it no more: nobody is asked, and it counts for nothing. */
    takenBackAt: timestamp('taken_back_at', { withTimezone: true }),
    /** Their `sub` again, once they are a member themselves: it goes with their membership. */
    joinedAs: text('joined_as'),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    uniqueIndex('members_meetings_pair').on(table.tenant, table.sub, table.member),
    foreignKey({
      name: 'members_meetings_member_fk',
      columns: [table.tenant, table.member],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_meetings_joined_as_fk',
      columns: [table.tenant, table.joinedAs],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_meetings_member').on(table.tenant, table.member, table.createdAt),
    // For forgetting the ones from long ago, whichever tenant they belong to.
    index('members_meetings_created_at').on(table.createdAt),
  ]
)

/**
 * Members who work together and say so, for the two of them alone: one asks,
 * and the other says yes. Ended, it is gone. A no is never told, and is
 * forgotten with the question, after 60 days.
 */
export const friends = pgTable(
  'members_friends',
  {
    tenant: tenant(),
    /** Who asked, by their `sub`. */
    asker: text('asker').notNull(),
    asked: text('asked').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
    /** Set with a yes: they are friends since. */
    since: timestamp('since', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.asker, table.asked] }),
    foreignKey({
      name: 'members_friends_asker_fk',
      columns: [table.tenant, table.asker],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_friends_asked_fk',
      columns: [table.tenant, table.asked],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_friends_asked').on(table.tenant, table.asked),
    index('members_friends_created_at').on(table.createdAt),
  ]
)

/** A strike that was taken back: both, with who and when. */
export interface Undone {
  struckAt: string
  /** By their `sub`, both of them. */
  struckBy: string
  because: string
  at: string
  by: string
}

/**
 * What members gave of their time, each entry as it was written: it counts
 * once it is here. Theirs alone to change or delete, until whoever may let
 * people in strikes it: then it stays as it is, and counts for nothing, for as
 * long as nobody takes that back. It goes with them when they do.
 */
export const hours = pgTable(
  'members_hours',
  {
    tenant: tenant(),
    /** Made from the form it was sent with, so that one form is one entry however often it is sent: see `hours.ts`. */
    id: uuid('id').notNull(),
    /** Whose hours they are. */
    sub: text('sub').notNull(),
    /** The day, and when it started where they said: as on a calendar and a clock on the wall there, in no time zone. */
    day: date('day', { mode: 'string' }).notNull(),
    startedAt: time('started_at'),
    minutes: integer('minutes').notNull(),
    /** Keeping the space open, or any other work. */
    kind: text('kind').$type<HoursKind>().notNull(),
    /** What it was, in the words of whoever logged it. */
    what: text('what').notNull(),
    /** Whoever logged it for them, by their `sub`: null where they did themselves. */
    loggedBy: text('logged_by'),
    /** Whoever they worked with, who logged theirs first and asked them: they said yes. */
    askedBy: text('asked_by'),
    /** Which entry of theirs that was, for as long as this one is kept: all that came of one go by it. */
    askedAbout: uuid('asked_about'),
    /** When whose it is last changed it: the words are theirs since, whoever logged it. */
    changedAt: timestamp('changed_at', { withTimezone: true }),
    /** Struck, by whom and why: all three, or none, where it counts. */
    struckAt: timestamp('struck_at', { withTimezone: true }),
    struckBy: text('struck_by'),
    struckBecause: text('struck_because'),
    /** The times before that it was struck and put back, the first of them first. */
    undone: jsonb('undone').$type<Undone[]>().notNull().default([]),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    foreignKey({
      name: 'members_hours_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_hours_member').on(table.tenant, table.sub, table.day.desc()),
    // For everybody's in a year.
    index('members_hours_day').on(table.tenant, table.day),
  ]
)

/**
 * Entries that were deleted, by nothing but their ID, for 60 days: a form that
 * is sent again, as a browser does when it loads a page anew, does not bring
 * back what somebody deleted.
 */
export const hoursDeleted = pgTable(
  'members_hours_deleted',
  {
    tenant: tenant(),
    id: uuid('id').notNull(),
    deletedAt: timestamp('deleted_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.id] }), index('members_hours_deleted_deleted_at').on(table.deletedAt)]
)

/**
 * Members who were there too, as whoever logged an entry says. What they are
 * asked is the entry as it is now, and is gone with it, and after 60 days.
 * Once they answer they are not asked again, and which answer it was is not
 * here: with a yes, the hours are theirs as well.
 */
export const hoursAsked = pgTable(
  'members_hours_asked',
  {
    tenant: tenant(),
    /** The entry of whoever asks. */
    entry: uuid('entry').notNull(),
    /** Who is asked. */
    sub: text('sub').notNull(),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
    answeredAt: timestamp('answered_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.entry, table.sub] }),
    foreignKey({
      name: 'members_hours_asked_entry_fk',
      columns: [table.tenant, table.entry],
      foreignColumns: [hours.tenant, hours.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_hours_asked_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_hours_asked_member').on(table.tenant, table.sub, table.createdAt),
    // For forgetting the ones from long ago, whichever tenant they belong to.
    index('members_hours_asked_created_at').on(table.createdAt),
  ]
)

/** What somebody confirmed of an applicant: the answer, who gave it, as their `sub`, and when. */
export interface ConfirmedFact {
  value: boolean | number | string
  by: string
  at: string
}

/**
 * Somebody who asked to join where the organization's documents ask more of
 * them than this service can tell: that they came to a meeting, say. Whoever
 * the documents leave it to confirms each thing here. It is gone once they
 * are a member, when they take it back, or a year after anybody last touched it.
 */
export const applications = pgTable(
  'members_applications',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    /** As the id service last said, as a member's are. Asking takes a verified address. */
    email: text('email').notNull(),
    name: text('name'),
    /** The member whose referral they asked with, which that used up. */
    referredBy: text('referred_by'),
    /** What the documents ask of them, by the fact's id, as far as it is known. */
    confirmed: jsonb('confirmed').$type<Record<string, ConfirmedFact>>().notNull().default({}),
    /** When whoever looks them over turned them down: they are told so, and can ask again. */
    declinedAt: timestamp('declined_at', { withTimezone: true }),
    appliedAt: timestamp('applied_at', { withTimezone: true }).notNull().defaultNow(),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
    /** When the id service was told that they are joining, as of a member. */
    toldIdAt: timestamp('told_id_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.sub] }),
    // For forgetting the ones nobody came back to, whichever tenant they belong to.
    index('members_applications_updated_at').on(table.updatedAt),
  ]
)

/** A question of the organization's application as it was asked, and what somebody answered: it reads the same once the form has changed. */
export interface Answered {
  id: string
  asks: string
  answer: AnswerKind
  /** Their words; `yes` or `no`; or what they picked, by its id. */
  value: string | string[]
  /** What there was to pick from. */
  options?: { id: string; label: string }[]
}

/**
 * What somebody answered on the organization's application, whether they are
 * waiting to join or have since. Whoever looks applicants over reads it, and
 * nobody else. It is forgotten when they take their request back, when they
 * say so as a member, or a year after it was last touched.
 */
export const answers = pgTable(
  'members_answers',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    answers: jsonb('answers').$type<Answered[]>().notNull(),
    /** Null while something that needs an answer has none: kept for them to go on with. */
    handedInAt: timestamp('handed_in_at', { withTimezone: true }),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] }), index('members_answers_updated_at').on(table.updatedAt)]
)

/**
 * The application as somebody is changing it: theirs alone, until they send it
 * to procedure, which keeps it and has it agreed to. See `form-drafts.ts`.
 */
export const formDrafts = pgTable(
  'members_form_drafts',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    parts: jsonb('parts').$type<FormPart[]>().notNull(),
    /** The draft at procedure that this goes on with, where there is one. */
    draft: text('draft'),
    /** Which version of the policy it was started from; null where there was none. */
    resourceVersion: text('resource_version'),
    updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.sub] })]
)

/**
 * An organization that is being set up, or was: whoever opened its site, as
 * the id service says, puts down who its members are before anybody else can
 * be one. A site from before this has no row, and nothing to set up.
 */
export const organizations = pgTable('members_organizations', {
  tenant: tenant().primaryKey(),
  /** Who sets it up, by their `sub`. */
  organizer: text('organizer').notNull(),
  /** Whether it has members already, or is only starting. Null until they say. */
  kind: text('kind').$type<'existing' | 'new'>(),
  /** They set it up for a group they are not one of, and are its advisor once its members are invited. */
  advises: boolean('advises').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  /** When its members were invited, and the organizer became one of them, or their advisor. */
  setUpAt: timestamp('set_up_at', { withTimezone: true }),
})

/** A position somebody on that list has. `isUntold` where the id service could not be told, as it is by an address or an account and there was neither: it is given there, by hand. */
export interface ListedPosition {
  title: string
  isUntold?: true
}

/**
 * Who the members were when the organization was set up: each becomes a member
 * here once they sign in with the address they were invited at. Somebody with
 * no address stays on it, until there is one.
 */
export const roll = pgTable(
  'members_roll',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    name: text('name').notNull(),
    /** Lowercase, as it is looked up. */
    email: text('email'),
    /** What they are to the organization, as its documents call it: "Treasurer". Once the id service keeps the positions, the committees they are on alone. */
    roles: jsonb('roles').$type<string[]>().notNull().default([]),
    /** The positions among those, once the id service was told of them, which has given them since, or gives them as somebody takes this place: for whoever looks through the list, and for nothing else. */
    positions: jsonb('positions').$type<ListedPosition[]>().notNull().default([]),
    status: text('status').$type<'probationary' | 'active'>().notNull().default('active'),
    /** The day they became a member, where that is known. */
    since: timestamp('since', { withTimezone: true }),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    /** The member they are now, by their `sub`. The organizer's says so from the start. */
    claimedBy: text('claimed_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    // An address is one person's, and so is an account.
    uniqueIndex('members_roll_email').on(table.tenant, table.email),
    uniqueIndex('members_roll_claimed_by').on(table.tenant, table.claimedBy),
  ]
)

/**
 * Whoever helps an organization from outside it, as somebody who set it up for
 * the group does, or somebody from the organization it is a part of. They are
 * no member: they read what members read and write drafts, and have no part in
 * what is decided. Whoever lets people in can have one, and can end it.
 */
export const advisors = pgTable(
  'members_advisors',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    name: text('name').notNull(),
    /** Lowercase, as it is looked up: they are one once they sign in with it. */
    email: text('email'),
    /** The organization they are from, in whatever words were given: "The Maple Land Trust". */
    organization: text('organization'),
    /** Who they are, by their `sub`, once they have signed in. */
    sub: text('sub'),
    invitedAt: timestamp('invited_at', { withTimezone: true }),
    /** When they became one. */
    since: timestamp('since', { withTimezone: true }),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    uniqueIndex('members_advisors_email').on(table.tenant, table.email),
    uniqueIndex('members_advisors_sub').on(table.tenant, table.sub),
  ]
)

/**
 * The keys members signs in to a site's id service with: one set for each
 * site, so it is somebody else on every one. Each is encrypted with a key made
 * from `FG_MEMBERS_SECRET`; the half of it anyone may have is published at
 * /auth/jwks. See `client-keys.ts`.
 */
export const clientKeys = pgTable(
  'members_client_keys',
  {
    tenant: tenant(),
    kid: text('kid').notNull(),
    /** A compact JWE: the private JWK. */
    sealed: text('sealed').notNull(),
    /** Which `FG_MEMBERS_SECRET` it is sealed with, as `secretId` names them. */
    sealedWith: text('sealed_with').notNull(),
    /** Asked to be replaced before its time: `pnpm keys rotate`. The next one is made when it is next looked at. */
    due: boolean('due').notNull().default(false),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.kid] }),
    // For sealing again what a secret on its way out sealed, whichever tenant it belongs to.
    index('members_client_keys_sealed_with').on(table.sealedWith),
  ]
)

/**
 * What whoever runs this deployment had it do, each with an
 * `FG_OPERATOR_TOKEN` that works once. Of the deployment rather than a tenant.
 */
export const operations = pgTable('members_operations', {
  /** SHA-256 of the token, which is how it is known to be used up. */
  token: text('token').primaryKey(),
  /** What was done, in words. */
  operation: text('operation').notNull(),
  performedAt: timestamp('performed_at', { withTimezone: true }).notNull().defaultNow(),
})

/**
 * What was decided about somebody, and what of theirs went to another service,
 * as Open Policy Agent logs its own decisions, for audits: `@fairgarden/policy`'s
 * decision log, with the tenant it was made for, which the decision's input
 * names. What is left out of it is in `policy.ts`.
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

/** The policy as the organization's documents have it now, which procedure delivers: see `policy-deliveries.ts`. */
export const deliveredPolicies = deliveredPolicyTable('members_delivered_policies')

/**
 * The organization's documents as a decision of a meeting was held against
 * them: each version once for a site, and only for as long as such a decision
 * can be put right. By then the site can have been deployed with others, or
 * been given others, any number of times.
 */
export const keptDocuments = pgTable(
  'members_kept_documents',
  {
    tenant: tenant(),
    revision: text('revision').notNull(),
    /** The whole of them, which decides as well as what was made of them to decide by. */
    whole: bytes('whole').notNull(),
    /** When something was first held against them last. */
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.revision] })]
)

/**
 * What is recorded of a member's dues in a year, by whoever keeps that. No
 * money moves here: it is a note that some did. Nothing is changed or deleted:
 * what puts a wrong one right is the next, and the last one counts.
 */
export const dues = pgTable(
  'members_dues',
  {
    tenant: tenant(),
    /** Whose dues they are. */
    sub: text('sub').notNull(),
    year: integer('year').notNull(),
    /** From 1, in the order they were recorded in. */
    nth: integer('nth').notNull(),
    /** The months it is for, January as 1, where the member pays in parts: none where it is for the whole year. */
    months: jsonb('months').$type<number[]>(),
    state: text('state').$type<DuesState>().notNull(),
    /** How much, as it was written: “$20”, or “two mornings of digging”. */
    amount: text('amount'),
    /** The same, where it reads as a number: in thousandths, and of which currency, where that is known. */
    thousandths: bigint('thousandths', { mode: 'number' }),
    currency: text('currency'),
    /** The day it was paid, as on a calendar. */
    day: date('day', { mode: 'string' }),
    /** In a word or two: “check 1042”. */
    how: text('how'),
    /** The way they were on then, as the documents had it: the year is judged by its months, and by what was asked, whatever they say later. None where they had none. */
    way: jsonb('way').$type<KeptWay>(),
    /** Whoever recorded it, by their `sub`. */
    recordedBy: text('recorded_by').notNull(),
    recordedAt: timestamp('recorded_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.sub, table.year, table.nth] }),
    foreignKey({
      name: 'members_dues_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_dues_year').on(table.tenant, table.year),
  ]
)

/** The way a member pays a year's dues by, of those that the documents offered then: by what they called it, and as they had it. */
export const duesWays = pgTable(
  'members_dues_ways',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    year: integer('year').notNull(),
    way: text('way').notNull(),
    /** Its months, and what was asked. */
    kept: jsonb('kept').$type<KeptWay>().notNull(),
    /** Whoever picked it, by their `sub`: the member, or whoever keeps the record. */
    pickedBy: text('picked_by').notNull(),
    pickedAt: timestamp('picked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.sub, table.year] }),
    foreignKey({
      name: 'members_dues_ways_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
  ]
)

/**
 * Members who ask for another arrangement for a year's dues, in a few words
 * for whoever keeps the record alone. It is gone, with the words, once
 * something is settled for that year, or as they take it back.
 */
export const duesAsked = pgTable(
  'members_dues_asked',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    year: integer('year').notNull(),
    words: text('words').notNull(),
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.sub, table.year] }),
    foreignKey({
      name: 'members_dues_asked_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
  ]
)

/** Each time what a member is here was changed: from what, to what, by whom or what, and why. The member reads it. */
export const membershipChanges = pgTable(
  'members_changes',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    sub: text('sub').notNull(),
    /** Null for somebody who was no member before it. */
    statusBefore: text('status_before').$type<'probationary' | 'active' | 'lapsed' | 'suspended'>(),
    status: text('status').$type<'probationary' | 'active' | 'lapsed' | 'suspended'>().notNull(),
    rolesBefore: jsonb('roles_before').$type<string[]>().notNull(),
    roles: jsonb('roles').$type<string[]>().notNull(),
    /** Why, in the words of whoever changed it: nothing where nobody was asked. */
    because: text('because'),
    /** The day that a hold ends by itself, where whoever put them on hold said one. */
    until: date('until', { mode: 'string' }),
    /** By whom: a member, who then says why; whoever runs this service; the list that the organization was set up with; a meeting; themselves; whoever gave or ended a position in the id service; or the organization's documents, which no longer have a committee. */
    through: text('through').$type<'member' | 'operator' | 'list' | 'meeting' | 'self' | 'id' | 'documents'>().notNull().default('member'),
    /** That member, by their `sub`. */
    changedBy: text('changed_by'),
    /** That meeting. */
    meeting: jsonb('meeting').$type<HeldMeeting>(),
    changedAt: timestamp('changed_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    foreignKey({
      name: 'members_changes_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_changes_member').on(table.tenant, table.sub, table.changedAt.desc()),
  ]
)

/** A meeting that something was decided at, as the service that holds them has it. */
export interface HeldMeeting {
  /** Who met, by the name procedure has for them: `membership`, `committee:tools`. */
  body: string
  name: string
  /** `2027-01-12` */
  heldOn: string
  /** Where its minutes are. */
  url: string
}

/**
 * Each committee that somebody came to be on, or that a meeting created. Which
 * ones there are, and what each is for, is for the organization's documents to
 * say, which can take a while after a meeting created one: until then it is
 * known by its name. See `committees.ts`.
 */
export const committees = pgTable(
  'members_committees',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    /** What the services of the site know it by: its id in the documents, or, until it has one, what is made of its name. */
    goesBy: text('goes_by').notNull(),
    name: text('name').notNull(),
    /** When the documents were first seen to have it, or to have it again. */
    saidAt: timestamp('said_at', { withTimezone: true }),
    /** When it was last seen that they no longer do. It is over then, and nobody is on it, unless they have it again since, or a meeting created it once more. */
    endedAt: timestamp('ended_at', { withTimezone: true }),
    /** The result that created it, by its `uid`. */
    createdBy: text('created_by'),
    createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [primaryKey({ columns: [table.tenant, table.id] }), uniqueIndex('members_committees_goes_by').on(table.tenant, table.goesBy)]
)

/** What a meeting decided of who is on a committee, as the service that holds the meetings told it last: see `committee-results.ts`. */
export const committeeResults = pgTable(
  'members_committee_results',
  {
    tenant: tenant(),
    /** That service's own for the decision, which a correction has as well. */
    uid: text('uid').notNull(),
    revision: integer('revision').notNull(),
    committee: uuid('committee').notNull(),
    meeting: jsonb('meeting').$type<HeldMeeting>().notNull(),
    /** Each by their account, whether or not they are a member here. */
    joined: jsonb('joined').$type<string[]>().notNull(),
    left: jsonb('left').$type<string[]>().notNull(),
    /** When it was first told, whatever was corrected since. */
    toldAt: timestamp('told_at', { withTimezone: true }).notNull().default(sql`clock_timestamp()`),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.uid] }),
    foreignKey({
      name: 'members_committee_results_committee_fk',
      columns: [table.tenant, table.committee],
      foreignColumns: [committees.tenant, committees.id],
    }).onDelete('cascade'),
  ]
)

/** What this service answers of something that a meeting decided, and has it do. */
export interface ActionAnswer {
  state: 'Done' | 'Waiting' | 'Refused'
  /** From a list that a service can go by: see `meeting-results.ts`. */
  reason?: string
  /** The same in words for people. */
  message?: string
  /** The policies of the organization that say no. */
  by?: { policy: string; title: string }[]
}

/** Of whom something was done, and the change in their record that says so. `left` is the last change of how they stood once it was done, where that is another by now: see `standsAs`. */
interface DoneTo {
  sub: string
  change: string
  left?: string | null
}

/** What was done, as far as it can be put back as it was: nothing, where it was so already; and for good, once the minutes are approved, or where it is of no kind that can be. */
export type ActionDone =
  | { is: 'nothing' | 'for-good' }
  /** `known` is what this service could tell of them by itself then, as the documents call it. What was written down before that was kept has none. */
  | ({ is: 'accepted'; application: Record<string, unknown>; known?: string[]; advisor: Record<string, unknown> | null } & DoneTo)
  /** `after` is the last change of how they stood before it, and null where there was none: not there, as above. */
  | ({ is: 'changed'; before: { status: 'probationary' | 'active' | 'lapsed' | 'suspended'; heldUntil: string | null }; after?: string | null } & DoneTo)

/** What a meeting decided that this service does for it, as the service that holds the meetings told it last: see `meeting-results.ts`. */
export const meetingResults = pgTable(
  'members_meeting_results',
  {
    tenant: tenant(),
    /** That service's own for the decision, which a correction has as well. */
    uid: text('uid').notNull(),
    revision: integer('revision').notNull(),
    action: text('action').notNull(),
    /** What it was told for each thing the action asks for; none where it was taken back. */
    values: jsonb('values').$type<Record<string, string | number>>().notNull(),
    vote: jsonb('vote').$type<{ for: number; against: number; present: number; entitled: number }>(),
    meeting: jsonb('meeting').$type<HeldMeeting>().notNull(),
    approved: boolean('approved').notNull(),
    answer: jsonb('answer').$type<ActionAnswer>().notNull(),
    /** Null where nothing was done. */
    done: jsonb('done').$type<ActionDone>(),
    /** Which version of the organization's documents it was held against first: a correction is, too. They are in `keptDocuments` for that. */
    documents: text('documents'),
    toldAt: timestamp('told_at', { withTimezone: true }).notNull().defaultNow(),
  },
  // For forgetting what is kept to put something back, whichever tenant it belongs to.
  (table) => [primaryKey({ columns: [table.tenant, table.uid] }), index('members_meeting_results_told_at').on(table.toldAt)]
)

/**
 * Each time somebody came to be on a committee, or left it, and how. The last
 * by its day is how it is now, and a member's `roles` say the same in words.
 * What somebody was on before there was any of this has no day.
 */
export const committeeSteps = pgTable(
  'members_committee_steps',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    committee: uuid('committee').notNull(),
    sub: text('sub').notNull(),
    isOn: boolean('is_on').notNull(),
    /** By what a meeting decided; by themselves; by whoever heads it, whom they asked; by whoever keeps the list; as the documents no longer have it; or from before. */
    how: text('how').$type<'meeting' | 'self' | 'asked' | 'keeper' | 'documents' | 'before'>().notNull(),
    /** Whoever did it for them, by their `sub`. */
    changedBy: text('changed_by'),
    /** What a meeting decided, by its `uid`: a correction of that takes the place of this. */
    result: text('result'),
    day: date('day', { mode: 'string' }),
    /** Of two on one day, the later one holds. */
    at: timestamp('at', { withTimezone: true }).notNull().default(sql`clock_timestamp()`),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    foreignKey({
      name: 'members_committee_steps_committee_fk',
      columns: [table.tenant, table.committee],
      foreignColumns: [committees.tenant, committees.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_committee_steps_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_committee_steps_member').on(table.tenant, table.sub),
    index('members_committee_steps_result').on(table.tenant, table.result),
  ]
)

/** Who asks whoever heads a committee to be on it: until that one says yes, or for as long after a no as it is said to them. */
export const committeeAsks = pgTable(
  'members_committee_asks',
  {
    tenant: tenant(),
    committee: uuid('committee').notNull(),
    sub: text('sub').notNull(),
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
    declinedAt: timestamp('declined_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.committee, table.sub] }),
    foreignKey({
      name: 'members_committee_asks_committee_fk',
      columns: [table.tenant, table.committee],
      foreignColumns: [committees.tenant, committees.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_committee_asks_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_committee_asks_member').on(table.tenant, table.sub),
  ]
)

/**
 * A line on a member's first page from whoever keeps the hours or the dues,
 * about something that is left to do in a year. For a year after: whether one
 * was sent lately is known by them.
 */
export const reminders = pgTable(
  'members_reminders',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    /** Whom it is for. */
    sub: text('sub').notNull(),
    about: text('about').$type<ReminderAbout>().notNull(),
    year: integer('year').notNull(),
    /** Which of the few there are: it is read in the reader's language. */
    words: text('words').$type<ReminderWords>().notNull(),
    /** A line in the sender's own, where they wrote one. */
    line: text('line'),
    sentBy: text('sent_by').notNull(),
    sentAt: timestamp('sent_at', { withTimezone: true }).notNull().defaultNow(),
    putAwayAt: timestamp('put_away_at', { withTimezone: true }),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    foreignKey({
      name: 'members_reminders_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_reminders_member').on(table.tenant, table.sub, table.about, table.sentAt.desc()),
    // For forgetting the ones from long ago, whichever tenant they belong to.
    index('members_reminders_sent_at').on(table.sentAt),
  ]
)

/**
 * When a member is usually free, by the clock where the organization is, for
 * whoever finds a time that most can come to: told to nobody but as a count.
 * See `availability.ts`. A row is there from the first time they say so until
 * they take it back.
 */
export const availability = pgTable(
  'members_availability',
  {
    tenant: tenant(),
    sub: text('sub').notNull(),
    /** What they picked of what most people say: `weekday-evenings`. */
    usual: jsonb('usual').$type<Usual[]>().notNull(),
    /** The times they wrote down themselves. */
    times: jsonb('times').$type<Stretch[]>().notNull(),
    /** What they can be asked to come to then. */
    purposes: jsonb('purposes').$type<Purpose[]>().notNull(),
    /** Of somebody whose times for volunteering are other ones: those. Nothing where the times above are for all that they can be asked to come to. */
    volunteering: jsonb('volunteering').$type<Times>(),
    /** When they last looked it over, whether or not they changed any of it. */
    lookedOverAt: timestamp('looked_over_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.sub] }),
    foreignKey({
      name: 'members_availability_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
  ]
)

/**
 * Each time another service asked how many of some members are free when: which
 * one, what for, and what it was told. Kept as long as decisions are. Whom it
 * was about is in `availabilityAskedAbout`.
 */
export const availabilityQuestions = pgTable(
  'members_availability_questions',
  {
    tenant: tenant(),
    id: uuid('id').notNull().defaultRandom(),
    /** `meetings`: what the service that asked is called to the id service. */
    service: text('service').notNull(),
    purpose: text('purpose').$type<Purpose>().notNull(),
    minutes: integer('minutes').notNull(),
    /** How many of them there are, and how many of those were counted. */
    of: integer('of').notNull(),
    answered: integer('answered').notNull(),
    /** What was counted for it, for as long as it holds: see `HELD_DAYS`. None where it was told nothing, or what another had been. */
    map: jsonb('map').$type<WeekMap>(),
    /** Who is in it, and what each of them said, by marks of both that nothing can be read from: see `marksOf`. As long as the map, and no longer. */
    counted: jsonb('counted').$type<Record<string, string>>(),
    /** That other one. */
    toldAs: uuid('told_as'),
    askedAt: timestamp('asked_at', { withTimezone: true }).notNull().defaultNow(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.id] }),
    index('members_availability_questions_tenant_asked_at').on(table.tenant, table.askedAt),
    // For forgetting the ones from long ago, whichever tenant they belong to.
    index('members_availability_questions_asked_at').on(table.askedAt),
  ]
)

/** Whom each of those was about: every member of the site among the accounts it was asked with. */
export const availabilityAskedAbout = pgTable(
  'members_availability_asked_about',
  {
    tenant: tenant(),
    question: uuid('question').notNull(),
    sub: text('sub').notNull(),
  },
  (table) => [
    primaryKey({ columns: [table.tenant, table.question, table.sub] }),
    foreignKey({
      name: 'members_availability_asked_about_question_fk',
      columns: [table.tenant, table.question],
      foreignColumns: [availabilityQuestions.tenant, availabilityQuestions.id],
    }).onDelete('cascade'),
    foreignKey({
      name: 'members_availability_asked_about_member_fk',
      columns: [table.tenant, table.sub],
      foreignColumns: [members.tenant, members.sub],
    }).onDelete('cascade'),
    index('members_availability_asked_about_member').on(table.tenant, table.sub),
  ]
)
