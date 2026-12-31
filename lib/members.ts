import { randomBytes } from 'node:crypto'
import { and, asc, count, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm'
import { noLongerAdvises } from './advisors.ts'
import { takeMembers } from './committee-results.ts'
import { db, type Transaction } from './db.ts'
import { writeTo } from './emails.ts'
import { confirmedBy, keepWithMember, takeBackMeetings } from './meetings.ts'
import { seenName } from './names.ts'
import { addressNow, settle } from './people.ts'
import type { AdmittedStatus } from './policy.ts'
import { besidesPositions } from './positions.ts'
import type { Profile } from './profile.ts'
import { holding, holdingToSeat } from './revocations.ts'
import { answers, applications, members, referrals, type ConfirmedFact } from './schema.ts'
import type { Shared } from './shared.ts'
import { STANDING, whoCounts } from './standing.ts'

export type Member = typeof members.$inferSelect
export type Referral = typeof referrals.$inferSelect
export type Application = typeof applications.$inferSelect

/** What to call a member on their own pages, and to whoever lets people in: as they prefer, or by what they shared. To another member it is `calledBy`, in `listing.ts`. */
export const nameOf = ({ nickname, name, email }: Member): string | null => seenName(nickname) ?? seenName(name) ?? email

/*
 * Every member and referral belongs to one tenant — the site they joined —
 * and every function here takes the tenant whose rows it may touch. The
 * same `sub` on two sites is two people, since each site has its own id
 * service, and their memberships never meet.
 */

export class ReferralUnavailableError extends Error {
  constructor() {
    super('That referral link has been used, or has expired.')
    this.name = 'ReferralUnavailableError'
  }
}

/** Someone joined while this was deciding: whatever made them a member stands. */
export class AlreadyMember extends Error {}

/** Use up a referral link, for whoever came with it: who gave it. */
const spendReferral = async (tx: Transaction, tenant: string, code: string, sub: string): Promise<string> => {
  const [used] = await tx
    .update(referrals)
    .set({ usedBy: sub, usedAt: sql`now()` })
    .where(and(eq(referrals.tenant, tenant), eq(referrals.id, code), isNull(referrals.usedBy), gt(referrals.expiresAt, sql`now()`)))
    .returning()
  if (!used) throw new ReferralUnavailableError()
  return used.referrer
}

/** Who referred somebody who joins, or asks to: with the link they come with, with one they asked with before, or by confirming that the two met. */
const referrerOf = async (tx: Transaction, tenant: string, sub: string, link: string | undefined, before: string | null | undefined): Promise<string | null> => {
  const known = [link, before].filter((by) => typeof by === 'string')
  const found = known.length > 0 ? await tx.select().from(members).where(and(eq(members.tenant, tenant), inArray(members.sub, known))) : []
  const [linked, asked] = [link, before].map((by) => found.find((member) => member.sub === by))
  return whoCounts(linked, asked, await confirmedBy(tenant, sub, tx))?.sub ?? link ?? before ?? null
}

/** Somebody who joins from their own session has what they shared at once; whom somebody else lets in, once they next sign in or change it. */
export interface Joining extends Shared {
  sub: string
  email?: string | null
  name: string | null
  /** The language they read. */
  locale?: string | null
  /** When the id service said all this, where it is from their own session. */
  toldAt?: number
  status: AdmittedStatus
  /** The referral link they came with. */
  referral?: string
  /** The member who referred them, where they asked to join with that link before. */
  referredBy?: string | null
}

/** They took back having asked to join while somebody was letting them in. */
export class NoLongerAskingError extends Error {
  constructor() {
    super('They are not asking to join any more.')
    this.name = 'NoLongerAskingError'
  }
}

/** The id service says by now that their address is not proven to be theirs, or they share none: nobody joins without, whoever lets them in. */
export class AddressUnprovenError extends Error {
  constructor() {
    super('They have no address that is proven to be theirs.')
    this.name = 'AddressUnprovenError'
  }
}

/** Whether somebody is this applicant's, on this site. */
const theirs = (tenant: string, sub: string) => and(eq(applications.tenant, tenant), eq(applications.sub, sub))

/**
 * Make someone a member, as the policy admitted them, using up the referral
 * they joined with, and what they asked it with: in a transaction that has
 * them to itself. `asked` is where somebody else lets them in: only while they
 * are still asking, and with an address that is still proven to be theirs.
 */
export const admitIn = async (tx: Transaction, tenant: string, joining: Joining, { asked = false } = {}): Promise<Member> => {
  const { sub, email, name, status, nickname, shownEmail, shownPhone } = joining
  if (asked && !(await addressNow(tenant, { sub, email: email ?? '' }, tx)).emailVerified) throw new AddressUnprovenError()
  const referredBy = await referrerOf(tx, tenant, sub, joining.referral && (await spendReferral(tx, tenant, joining.referral, sub)), joining.referredBy)
  const [made] = await tx.insert(members).values({ tenant, sub, email, name, nickname, shownEmail, shownPhone, status, referredBy }).onConflictDoNothing().returning()
  // Undoes claiming the referral.
  if (!made) throw new AlreadyMember()
  await settle(tx, tenant, sub, joining)
  await keepWithMember(tenant, sub, tx)
  await takeMembers(tx, tenant, sub)
  const waiting = await tx.delete(applications).where(theirs(tenant, sub)).returning({ declinedAt: applications.declinedAt })
  if (asked && !waiting.some(({ declinedAt }) => declinedAt === null)) throw new NoLongerAskingError()
  await noLongerAdvises(tenant, sub, tx)
  // Whoever joins by themselves is told on the page they are on.
  if (asked) await writeTo(tx, tenant, [{ sub, about: { what: 'welcome' } }])
  return (await findMember(tenant, sub, tx))!
}

/** The same in a transaction of its own. Joining again — from a second tab, say — changes nothing, and uses up no referral. */
export const admitMember = async (tenant: string, joining: Joining, how?: { asked: boolean }): Promise<Member> => {
  const { sub } = joining
  try {
    return await holdingToSeat(tenant, sub, (tx) => admitIn(tx, tenant, joining, how))
  } catch (error) {
    if (!(error instanceof AlreadyMember)) throw error
    return (await findMember(tenant, sub))!
  }
}

/**
 * Keep that somebody asked to join, using up the referral they asked with.
 * Asking again changes nothing of what was confirmed of them, and can bring
 * the referral they did not have before. After being turned down it starts over.
 */
export const applyToJoin = async (
  tenant: string,
  { sub, email, name, locale, referral, toldAt }: Pick<Joining, 'sub' | 'name' | 'locale' | 'referral' | 'toldAt'> & { email: string }
): Promise<Application> =>
  holding(tenant, sub, async (tx) => {
    const link = referral && (await spendReferral(tx, tenant, referral, sub))
    const [before] = await tx.select({ referredBy: applications.referredBy }).from(applications).where(theirs(tenant, sub)).for('update')
    const told = { email, name, referredBy: await referrerOf(tx, tenant, sub, link, before?.referredBy) }
    await tx
      .insert(applications)
      .values({ tenant, sub, ...told })
      .onConflictDoUpdate({
        target: [applications.tenant, applications.sub],
        set: { ...told, appliedAt: sql`case when ${applications.declinedAt} is null then ${applications.appliedAt} else now() end`, declinedAt: null, updatedAt: sql`now()` },
      })
    await settle(tx, tenant, sub, { email, name, locale, toldAt })
    const [application] = await tx.select().from(applications).where(theirs(tenant, sub))
    return application
  })

export const findApplication = async (tenant: string, sub: string): Promise<Application | undefined> => {
  const [application] = await (await db()).select().from(applications).where(theirs(tenant, sub))
  return application
}

const waitingAt = (tenant: string) => and(eq(applications.tenant, tenant), isNull(applications.declinedAt))

/** How many are on a page of those waiting. */
export const APPLICANTS_A_PAGE = 100

/** Everybody waiting to join, whoever has waited longest first, a page at a time. */
export const applicationsOf = async (tenant: string, page = 1): Promise<Application[]> =>
  (await db())
    .select()
    .from(applications)
    .where(waitingAt(tenant))
    .orderBy(asc(applications.appliedAt), asc(applications.sub))
    .limit(APPLICANTS_A_PAGE)
    .offset((page - 1) * APPLICANTS_A_PAGE)

export const countApplications = async (tenant: string): Promise<number> => {
  const [row] = await (await db()).select({ waiting: count() }).from(applications).where(waitingAt(tenant))
  return row.waiting
}

/**
 * Turn somebody down. They are told, and can ask again: with what they
 * answered as it was, to go over before they hand it in, and nothing
 * confirmed of them any more. False where they are not waiting.
 */
export const declineApplication = async (tenant: string, sub: string): Promise<boolean> =>
  holding(tenant, sub, async (tx) => {
    const [declined] = await tx
      .update(applications)
      .set({ declinedAt: sql`now()`, confirmed: {}, updatedAt: sql`now()` })
      .where(and(theirs(tenant, sub), isNull(applications.declinedAt)))
      .returning()
    if (!declined) return false
    await tx.update(answers).set({ handedInAt: null }).where(and(eq(answers.tenant, tenant), eq(answers.sub, sub)))
    await writeTo(tx, tenant, [{ sub, about: { what: 'turned-down' } }])
    return true
  })

/** They take it back, and nothing of it is kept: what they answered neither. Of whom they said they met, only that it was said: see `meetings.ts`. */
export const withdrawApplication = async (tenant: string, sub: string): Promise<void> => {
  await holding(tenant, sub, async (tx) => {
    await tx.delete(applications).where(theirs(tenant, sub))
    await tx.delete(answers).where(and(eq(answers.tenant, tenant), eq(answers.sub, sub)))
    await takeBackMeetings(tenant, sub, tx)
  })
}

/**
 * Keep what somebody confirmed of an applicant. Each fact named is set, or
 * forgotten where it is null; one confirmed as it was stays whoever's it was.
 */
export const confirmFacts = async (
  tenant: string,
  sub: string,
  by: string,
  said: Readonly<Record<string, ConfirmedFact['value'] | null>>
): Promise<Application | undefined> =>
  holding(tenant, sub, async (tx) => {
    // Two people at once: the second adds to what the first said.
    const [application] = await tx.select().from(applications).where(theirs(tenant, sub)).for('update')
    if (!application || application.declinedAt) return undefined
    const confirmed = { ...application.confirmed }
    const at = new Date().toISOString()
    for (const [id, value] of Object.entries(said)) {
      if (value === null) delete confirmed[id]
      else if (confirmed[id]?.value !== value) confirmed[id] = { value, by, at }
    }
    const [kept] = await tx.update(applications).set({ confirmed, updatedAt: sql`now()` }).where(theirs(tenant, sub)).returning()
    return kept
  })

export const findMember = async (tenant: string, sub: string, within?: Transaction): Promise<Member | undefined> => {
  const database = within ?? (await db())
  const [member] = await database
    .select()
    .from(members)
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  return member
}

/** What those in good standing are here, each list of roles once: whether any of them may do something is for the documents. */
export const rolesHeldIn = async (tenant: string): Promise<string[][]> => {
  const held = await (await db())
    .selectDistinct({ roles: members.roles })
    .from(members)
    .where(and(eq(members.tenant, tenant), inArray(members.status, [...STANDING])))
  return held.map(({ roles }) => roles)
}

/** Keep what a member says about themselves; undefined for somebody who is none. */
export const updateProfile = async (tenant: string, sub: string, update: Partial<Profile>, within?: Transaction): Promise<Member | undefined> => {
  const database = within ?? (await db())
  const [member] = await database
    .update(members)
    .set({ ...update, updatedAt: sql`now()` })
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    .returning()
  return member
}

/**
 * The `membership` claim, which the id service passes to other services a
 * member lets see it. No name: that is the id service's to give, to a service
 * they share their profile with. No positions either, which the id service
 * keeps, and adds. And nothing of what they tell the other members here.
 */
export const membershipClaim = (member: Member) => ({
  status: member.status,
  since: member.joinedAt.toISOString(),
  roles: besidesPositions(member),
})

const REFERRAL_DAYS = 30

/** A link a member gives someone they vouch for; used once, within 30 days. */
export const createReferral = async (tenant: string, referrer: string): Promise<Referral> => {
  const [referral] = await (await db())
    .insert(referrals)
    .values({
      tenant,
      id: randomBytes(16).toString('base64url'),
      referrer,
      expiresAt: sql`now() + ${REFERRAL_DAYS} * interval '1 day'`,
    })
    .returning()
  return referral
}

/** A member's referral links, newest first. */
export const referralsOf = async (tenant: string, referrer: string): Promise<Referral[]> =>
  (await db())
    .select()
    .from(referrals)
    .where(and(eq(referrals.tenant, tenant), eq(referrals.referrer, referrer)))
    .orderBy(desc(referrals.createdAt))
    .limit(20)

/** A referral link that can still be used, and who gave it. */
export const findReferral = async (
  tenant: string,
  code: string
): Promise<{ referral: Referral; referrer: Member } | undefined> => {
  const [row] = await (await db())
    .select({ referral: referrals, referrer: members })
    .from(referrals)
    .innerJoin(members, and(eq(members.tenant, referrals.tenant), eq(members.sub, referrals.referrer)))
    .where(
      and(
        eq(referrals.tenant, tenant),
        eq(referrals.id, code),
        isNull(referrals.usedBy),
        gt(referrals.expiresAt, sql`now()`)
      )
    )
  return row
}
