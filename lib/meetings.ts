import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { findAdvisor } from './advisors.ts'
import { db, type Executor, type Transaction } from './db.ts'
import { ASKED_DAYS } from './hours-written.ts'
import { calledBy } from './listing.ts'
import type { Member } from './members.ts'
import { seenName } from './names.ts'
import { newest } from './people.ts'
import { holding } from './revocations.ts'
import { applications, meetings, members } from './schema.ts'
import type { Session } from './session.ts'
import { inStanding, whoCounts } from './standing.ts'
import { whoGoesBy } from './usernames.ts'

/**
 * Whom somebody new here says they met, from the address on a member's name
 * tag. Each member is asked, and a yes counts as their referral, as a link
 * they gave would. A no, or nothing for 60 days, counts for nothing; whoever
 * says so is only ever told of a yes.
 *
 * They can take it back, and then nobody is asked and their name is gone from
 * it. That they said it is kept for its 60 days all the same: said again, it
 * is the same question, with the same answer where it had one. So nobody is
 * asked twice who said no, and nobody gets around how many can be asked.
 */

/** How many can be waiting of what one person says. */
export const MOST_WAITING = 3
/** How many members one person can name in 60 days, whatever became of each. */
export const MOST_NAMED = 10

/**
 * What a member's tag says to anybody at all. A name they did not choose can
 * be their legal one: it is only said where the id service made them a
 * username of it, which it asked them about.
 */
export const nameToAnybody = ({ nickname, name, username }: Pick<Member, 'nickname' | 'name' | 'username'>): string | null => seenName(nickname) ?? (username ? seenName(name) : null)

/** Whether they have an address, and so a code on their name tag for anybody to scan. */
export const hasTag = (member: Pick<Member, 'nickname' | 'name' | 'username'>): boolean => member.username !== null && nameToAnybody(member) !== null

/** What the member is told of whoever says so: what they go by, as to the other members once they are one. */
export const nameGiven = (person: Parameters<typeof calledBy>[0]): string | null => calledBy(person)?.slice(0, 200) ?? null

const isRecent = sql<boolean>`${meetings.createdAt} > now() - ${ASKED_DAYS} * interval '1 day'`
const byWhom = (tenant: string, sub: string) => and(eq(meetings.tenant, tenant), eq(meetings.sub, sub))
const isSaid = isNull(meetings.takenBackAt)
/** What a member is still to answer. */
const isOpen = and(isRecent, isSaid, isNull(meetings.answeredAt))

/** Whom somebody said they met, and whether that member has confirmed it. One that said no is as one that said nothing. */
export interface Met {
  id: string
  /** What the member goes by, to anybody. */
  name: string
  /** What the member was told that they go by. */
  given: string | null
  isConfirmed: boolean
}

/** All that counts of what somebody said, taken back or not, whoever said it first. */
const saidBy = async (executor: Executor, tenant: string, sub: string) => {
  const found = await executor
    .select({ id: meetings.id, member: meetings.member, given: meetings.name, confirmedAt: meetings.confirmedAt, takenBackAt: meetings.takenBackAt, isRecent, nickname: members.nickname, name: members.name, username: members.username })
    .from(meetings)
    .innerJoin(members, and(eq(members.tenant, meetings.tenant), eq(members.sub, meetings.member)))
    .where(and(byWhom(tenant, sub), or(isRecent, and(isNotNull(meetings.confirmedAt), isSaid))))
    .orderBy(asc(meetings.createdAt), asc(meetings.id))
  return found.map(({ nickname, name, username, ...said }) => ({ ...said, name: nameToAnybody({ nickname, name, username }) }))
}

/** What they are shown of it: not a member whose tag has no name any more. */
const shownOf = (said: Awaited<ReturnType<typeof saidBy>>): Met[] =>
  said.flatMap(({ id, name, given, confirmedAt, takenBackAt }) => (name === null || takenBackAt ? [] : [{ id, name, given, isConfirmed: confirmedAt !== null }]))

export const metBy = async (tenant: string, sub: string): Promise<Met[]> => shownOf(await saidBy(await db(), tenant, sub))

/** How it stands between somebody new and a member: what they can say, what they said, or why they can't say it now. */
export type Meeting = 'may-say' | 'waiting' | 'confirmed' | 'too-many' | 'enough'

const standsWith = async (executor: Executor, tenant: string, sub: string, member: string): Promise<{ is: Meeting; before?: { id: string; isConfirmed: boolean } }> => {
  const said = await saidBy(executor, tenant, sub)
  const one = said.find((known) => known.member === member)
  if (one && !one.takenBackAt) return { is: one.confirmedAt ? 'confirmed' : 'waiting' }
  const before = one && { id: one.id, isConfirmed: one.confirmedAt !== null }
  if (before?.isConfirmed) return { is: 'may-say', before }
  if (shownOf(said).filter(({ isConfirmed }) => !isConfirmed).length >= MOST_WAITING) return { is: 'too-many' }
  if (!before && said.filter((known) => known.isRecent).length >= MOST_NAMED) return { is: 'enough' }
  return { is: 'may-say', before }
}

export const meetingWith = async (tenant: string, sub: string, member: string): Promise<Meeting> => (await standsWith(await db(), tenant, sub, member)).is

/**
 * Keep that somebody met the member an address leads to, and ask that member.
 * Said twice, it is asked once; said of too many, or of nobody who is a member
 * now, it is not kept. Only for somebody new: not for a member, nor for
 * whoever advises the organization. Whether it is said now.
 */
export const sayMet = async (tenant: string, session: Pick<Session, 'sub' | 'name' | 'nickname' | 'toldAt'>, address: string): Promise<boolean> => {
  const { sub } = session
  const member = await whoGoesBy(tenant, address)
  if (!member || !inStanding(member) || nameToAnybody(member) === null) return false
  const [already] = await (await db()).select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  if (already || (await findAdvisor(tenant, sub))) return false
  // One at a time of theirs, so that two tabs do not make four of three.
  return holding(tenant, sub, async (tx) => {
    const { is, before } = await standsWith(tx, tenant, sub, member.sub)
    if (is !== 'may-say') return is === 'waiting' || is === 'confirmed'
    const { name, nickname = null } = await newest(tx, tenant, sub, session)
    const given = nameGiven({ name, nickname })
    if (before) {
      await tx.update(meetings).set({ takenBackAt: null, name: given }).where(and(eq(meetings.tenant, tenant), eq(meetings.id, before.id)))
      if (before.isConfirmed) await refer(tx, tenant, sub, member)
      return true
    }
    // One from longer ago than that: it is asked anew.
    await tx.delete(meetings).where(and(byWhom(tenant, sub), eq(meetings.member, member.sub)))
    await tx.insert(meetings).values({ tenant, sub, name: given, member: member.sub })
    return true
  })
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const one = (tenant: string, id: string) => and(eq(meetings.tenant, tenant), eq(meetings.id, id))
const TAKEN_BACK = { takenBackAt: sql`now()`, name: null }

/** Somebody takes back one that waits: what that member goes by, or undefined where nothing waits there. */
export const takeBackMet = async (tenant: string, sub: string, id: string): Promise<{ name: string | null } | undefined> => {
  if (!UUID.test(id)) return undefined
  const database = await db()
  const [taken] = await database
    .update(meetings)
    .set(TAKEN_BACK)
    .where(and(one(tenant, id), eq(meetings.sub, sub), isSaid, isNull(meetings.confirmedAt), isRecent))
    .returning({ member: meetings.member })
  if (!taken) return undefined
  const [member] = await database.select().from(members).where(and(eq(members.tenant, tenant), eq(members.sub, taken.member)))
  return { name: member ? nameToAnybody(member) : null }
}

/** They take back wanting to join, and with it whom they met. */
export const takeBackMeetings = async (tenant: string, sub: string, within: Executor): Promise<void> => {
  await within.update(meetings).set(TAKEN_BACK).where(and(byWhom(tenant, sub), isSaid))
}

/** Somebody whom a member is asked whether they met. */
export interface Claimed {
  id: string
  /** What they go by: null where they shared no name. */
  name: string | null
}

/** Everybody a member is asked about, whoever asked first. */
export const claimedOf = async (tenant: string, member: string): Promise<Claimed[]> =>
  (await db())
    .select({ id: meetings.id, name: meetings.name })
    .from(meetings)
    .where(and(eq(meetings.tenant, tenant), eq(meetings.member, member), isOpen))
    .orderBy(asc(meetings.createdAt), asc(meetings.id))

/** A referral of somebody, for whichever they are by now: a member, somebody who asked to join, or nobody yet, who is told of it once they ask. */
const refer = async (tx: Transaction, tenant: string, sub: string, member: Pick<Member, 'sub' | 'status'>): Promise<void> => {
  await tx.update(members).set({ referredBy: member.sub }).where(and(eq(members.tenant, tenant), eq(members.sub, sub), isNull(members.referredBy)))
  const theirs = and(eq(applications.tenant, tenant), eq(applications.sub, sub))
  const [application] = await tx.select({ referredBy: applications.referredBy }).from(applications).where(theirs).for('update')
  if (!application) return
  const [before] = application.referredBy ? await tx.select({ sub: members.sub, status: members.status }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, application.referredBy))) : []
  if (whoCounts<Pick<Member, 'sub' | 'status'>>(before, member) === member) await tx.update(applications).set({ referredBy: member.sub, updatedAt: sql`now()` }).where(theirs)
}

/**
 * A member says whether they met somebody. With a yes they referred them,
 * unless another member did before: see `refer`. What whoever it was about
 * goes by, or undefined where there is nothing to answer any more.
 */
export const answerMet = async (tenant: string, member: Pick<Member, 'sub' | 'status'>, id: string, isYes: boolean): Promise<{ name: string | null } | undefined> => {
  if (!UUID.test(id) || !inStanding(member)) return undefined
  const asked = and(one(tenant, id), eq(meetings.member, member.sub), isOpen)
  const [about] = await (await db()).select({ sub: meetings.sub }).from(meetings).where(asked)
  if (!about) return undefined
  return holding(tenant, about.sub, async (tx) => {
    const [said] = await tx
      .update(meetings)
      .set({ answeredAt: sql`now()`, ...(isYes ? { confirmedAt: sql`now()` } : {}) })
      .where(asked)
      .returning({ sub: meetings.sub, name: meetings.name })
    if (said && isYes) await refer(tx, tenant, said.sub, member)
    return said && { name: said.name }
  })
}

/** The member who referred somebody by saying that they met: the one who counts, where several did. */
export const confirmedBy = async (tenant: string, sub: string, within?: Executor): Promise<Member | undefined> => {
  const found = await (within ?? (await db()))
    .select({ member: members })
    .from(meetings)
    .innerJoin(members, and(eq(members.tenant, meetings.tenant), eq(members.sub, meetings.member)))
    .where(and(byWhom(tenant, sub), isSaid, isNotNull(meetings.confirmedAt)))
    .orderBy(asc(meetings.confirmedAt))
  return whoCounts(...found.map(({ member }) => member))
}

/**
 * They go by something else now: what the members they named are asked about.
 * With no name any more they are asked nothing, as where it is taken back,
 * since nobody can tell whom it is about. That one said no already is not to
 * be seen from it, so that goes as well, and only a yes stays; said again,
 * each has the answer it had. What was said with no name from the start
 * stays: the member is asked about somebody who gave none.
 */
export const renameMeetings = async (tenant: string, sub: string, person: Pick<Member, 'nickname' | 'name'>, within: Executor): Promise<void> => {
  const name = nameGiven(person)
  if (name === null) await within.update(meetings).set(TAKEN_BACK).where(and(byWhom(tenant, sub), isSaid, isNotNull(meetings.name), isNull(meetings.confirmedAt)))
  await within.update(meetings).set({ name }).where(and(byWhom(tenant, sub), isSaid))
}

/** They are a member from now on, and what they said before that goes with it: once they are deleted, so is this. */
export const keepWithMember = async (tenant: string, sub: string, within: Executor): Promise<void> => {
  await within.update(meetings).set({ joinedAs: sub }).where(byWhom(tenant, sub))
}

/** Forget what is over: what nobody confirmed in time, or was taken back, and what was confirmed so long ago that it is no use to anybody. */
export const forgetOldMeetings = async (within: Executor, longest: number): Promise<void> => {
  await within.delete(meetings).where(or(and(sql`not ${isRecent}`, or(isNull(meetings.confirmedAt), isNotNull(meetings.takenBackAt))), sql`${meetings.createdAt} < now() - ${longest} * interval '1 day'`))
}

/** Forget what somebody said whose asking to join is forgotten too. What they said since stands for its 60 days. */
export const forgetMeetingsOf = async (tenant: string, sub: string, within: Executor): Promise<void> => {
  await within.delete(meetings).where(and(byWhom(tenant, sub), sql`not ${isRecent}`))
}
