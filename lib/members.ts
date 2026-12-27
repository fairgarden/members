import { randomBytes } from 'node:crypto'
import { and, asc, count, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm'
import { noLongerAdvises } from './advisors.ts'
import { db, type Transaction } from './db.ts'
import { confirmedBy, keepWithMember, renameMeetings, takeBackMeetings } from './meetings.ts'
import { seenName } from './names.ts'
import type { AdmittedStatus } from './policy.ts'
import type { Profile } from './profile.ts'
import { answers, applications, members, referrals, type ConfirmedFact } from './schema.ts'
import type { Shared } from './shared.ts'
import { STANDING, whoCounts } from './standing.ts'
import { keepUsername } from './usernames.ts'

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

/**
 * On sign-in: refresh what the id service told us about a member, or about
 * somebody who asked to be one. Signing in does not make anyone one; joining
 * does, when the policy admits them. The last email address they shared stays
 * until they share another. What they let the other members see does not: once
 * they no longer share it, nothing of it is kept.
 */
export const refreshMember = async (
  tenant: string,
  sub: string,
  { email, name, nickname, username, shownEmail = null, shownPhone = null }: { email?: string | null; name: string | null } & Shared
): Promise<Member | undefined> => {
  // It said that they have no username: it may never have heard that they are joining, and is told again.
  const told = { ...(email ? { email } : {}), name, updatedAt: sql`now()`, ...(username === null ? { toldIdAt: null } : {}) }
  // All of it or nothing: a name beside a username made from another is told to anybody who asks for that.
  return (await db()).transaction(async (tx) => {
    const [member] = await tx
      .update(members)
      // Undefined, as an id service says that has yet to know of one, leaves the nickname they had.
      .set({ ...told, nickname, shownEmail, shownPhone })
      .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
      .returning()
    if (member) await keepUsername(tenant, sub, username, tx)
    else await tx.update(applications).set(told).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub)))
    await renameMeetings(tenant, sub, { name, nickname: nickname ?? null }, tx)
    return member
  })
}

/** Keep what a member lets the others see of how to reach them, and change nothing else of them. */
export const keepShown = async (tenant: string, sub: string, { shownEmail = null, shownPhone = null }: Pick<Shared, 'shownEmail' | 'shownPhone'>): Promise<void> => {
  await (await db())
    .update(members)
    .set({ shownEmail, shownPhone, updatedAt: sql`now()` })
    .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
}

export class ReferralUnavailableError extends Error {
  constructor() {
    super('That referral link has been used, or has expired.')
    this.name = 'ReferralUnavailableError'
  }
}

/** Someone joined while this was deciding: whatever made them a member stands. */
class AlreadyMember extends Error {}

/** Use up a referral link, for whoever came with it: who gave it. */
const useReferral = async (tx: Transaction, tenant: string, code: string, sub: string): Promise<string> => {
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

/** Somebody who joins from their own session has what they shared at once; whom somebody else lets in, once they next sign in. */
export interface Joining extends Shared {
  sub: string
  email?: string | null
  name: string | null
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

/** Whether somebody is this applicant's, on this site. */
const theirs = (tenant: string, sub: string) => and(eq(applications.tenant, tenant), eq(applications.sub, sub))

/**
 * Make someone a member, as the policy admitted them, using up the referral
 * they joined with, and what they asked it with. Joining again — from a second
 * tab, say — changes nothing, and uses up no referral. `asked` is where
 * somebody else lets them in: only while they are still asking.
 */
export const admitMember = async (tenant: string, joining: Joining, { asked = false } = {}): Promise<Member> => {
  const database = await db()
  try {
    return await database.transaction(async (tx) => {
      const { sub, email, name, status, nickname, username, shownEmail, shownPhone } = joining
      const referredBy = await referrerOf(tx, tenant, sub, joining.referral && (await useReferral(tx, tenant, joining.referral, sub)), joining.referredBy)
      const [member] = await tx.insert(members).values({ tenant, sub, email, name, nickname, shownEmail, shownPhone, status, referredBy }).onConflictDoNothing().returning()
      // Undoes claiming the referral.
      if (!member) throw new AlreadyMember()
      await keepUsername(tenant, sub, username, tx)
      await keepWithMember(tenant, sub, tx)
      const waiting = await tx.delete(applications).where(theirs(tenant, sub)).returning({ declinedAt: applications.declinedAt })
      if (asked && !waiting.some(({ declinedAt }) => declinedAt === null)) throw new NoLongerAskingError()
      await noLongerAdvises(tenant, sub, tx)
      return member
    })
  } catch (error) {
    if (!(error instanceof AlreadyMember)) throw error
    return (await findMember(tenant, joining.sub))!
  }
}

/**
 * Keep that somebody asked to join, using up the referral they asked with.
 * Asking again changes nothing of what was confirmed of them, and can bring
 * the referral they did not have before. After being turned down it starts over.
 */
export const applyToJoin = async (
  tenant: string,
  { sub, email, name, referral }: { sub: string; email: string; name: string | null; referral?: string }
): Promise<Application> =>
  (await db()).transaction(async (tx) => {
    const link = referral && (await useReferral(tx, tenant, referral, sub))
    const [before] = await tx.select({ referredBy: applications.referredBy }).from(applications).where(theirs(tenant, sub)).for('update')
    const told = { email, name, referredBy: await referrerOf(tx, tenant, sub, link, before?.referredBy) }
    const [application] = await tx
      .insert(applications)
      .values({ tenant, sub, ...told })
      .onConflictDoUpdate({
        target: [applications.tenant, applications.sub],
        set: { ...told, appliedAt: sql`case when ${applications.declinedAt} is null then ${applications.appliedAt} else now() end`, declinedAt: null, updatedAt: sql`now()` },
      })
      .returning()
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
  (await db()).transaction(async (tx) => {
    const [declined] = await tx
      .update(applications)
      .set({ declinedAt: sql`now()`, confirmed: {}, updatedAt: sql`now()` })
      .where(and(theirs(tenant, sub), isNull(applications.declinedAt)))
      .returning()
    if (!declined) return false
    await tx.update(answers).set({ handedInAt: null }).where(and(eq(answers.tenant, tenant), eq(answers.sub, sub)))
    return true
  })

/** They take it back, and nothing of it is kept: what they answered neither. Of whom they said they met, only that it was said: see `meetings.ts`. */
export const withdrawApplication = async (tenant: string, sub: string): Promise<void> => {
  await (await db()).transaction(async (tx) => {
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
  (await db()).transaction(async (tx) => {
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

export const findMember = async (tenant: string, sub: string): Promise<Member | undefined> => {
  const database = await db()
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
 * they share their profile with. And nothing of what they tell the other
 * members here.
 */
export const membershipClaim = (member: Member) => ({
  status: member.status,
  since: member.joinedAt.toISOString(),
  roles: member.roles,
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
