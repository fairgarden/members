import { and, desc, eq, lte, or, sql } from 'drizzle-orm'
import { keepChange, oneAtATime } from './changes.ts'
import { membersAmong } from './committees.ts'
import { db, type Transaction } from './db.ts'
import type { Member } from './members.ts'
import { meetingResults, members, membershipChanges, type HeldMeeting } from './schema.ts'
import { signsInAgain } from './signals.ts'

/**
 * A membership that is on hold, and how it comes to be one again.
 *
 * A meeting can say until when. On that day they are what they were before, by
 * itself: it is looked for whenever anybody comes by, and before anything is
 * told of somebody whose day it is, so nobody waits for an officer to lift it.
 * It is in the record as the meeting's, which decided that as well.
 *
 * Whoever runs this service, or lets people in, sets no day: that is until
 * somebody changes it.
 */

/** What of a member somebody can decide. */
export type Standing = Pick<Member, 'status' | 'roles' | 'heldUntil'>

/** What a member is here changes, in a transaction that has what members are to itself: it is kept with who did it, or what, and the other services have them sign in again. What the change is kept by. */
export const changeStanding = async (tx: Transaction, before: Member, after: Standing, through: Parameters<typeof keepChange>[1], by: Parameters<typeof keepChange>[4], how?: Parameters<typeof keepChange>[5]): Promise<string | undefined> => {
  const { tenant, sub } = before
  const heldUntil = after.status === 'suspended' ? after.heldUntil : null
  await tx.update(members).set({ status: after.status, roles: after.roles, heldUntil, updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  const id = await keepChange(tx, through, { ...before, ...after }, before, by, how)
  await signsInAgain(tx, tenant, sub)
  return id
}

/** What somebody was before their membership was put on hold, and which meeting did that, if one did. Active, where that is not known. */
export const beforeHold = async (tx: Transaction, { tenant, sub }: Pick<Member, 'tenant' | 'sub'>): Promise<{ status: Member['status']; meeting: HeldMeeting | null }> => {
  const [hold] = await tx
    .select({ status: membershipChanges.statusBefore, meeting: membershipChanges.meeting })
    .from(membershipChanges)
    .where(and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.sub, sub), eq(membershipChanges.status, 'suspended'), sql`${membershipChanges.statusBefore} is distinct from 'suspended'`))
    .orderBy(desc(membershipChanges.changedAt))
    .limit(1)
  return { status: hold?.status ?? 'active', meeting: hold?.meeting ?? null }
}

const isEnded = ({ status, heldUntil }: Pick<Standing, 'status' | 'heldUntil'>): boolean => status === 'suspended' && heldUntil !== null && heldUntil <= new Date().toISOString().slice(0, 10)

/** How somebody stands today, who was to be on hold until a day: once that has come, as they did before it. `from` is how they stand until now. */
export const standingToday = async (tx: Transaction, { tenant, sub }: Pick<Member, 'tenant' | 'sub'>, to: Pick<Standing, 'status' | 'heldUntil'>, from: Pick<Standing, 'status'>): Promise<Pick<Standing, 'status' | 'heldUntil'>> =>
  isEnded(to) ? { status: from.status === 'suspended' ? (await beforeHold(tx, { tenant, sub })).status : from.status, heldUntil: null } : to

/** The last change of how somebody stands, by what it is kept by: of their status, or of how long a hold is for. What else they are here is none, nor is a hold that was over as it was told. */
export const lastChange = async (tx: Transaction, { tenant, sub }: Pick<Member, 'tenant' | 'sub'>): Promise<string | null> => {
  const isOfHold = and(eq(membershipChanges.status, 'suspended'), or(sql`${membershipChanges.until} is not null`, sql`${membershipChanges.rolesBefore} = ${membershipChanges.roles}`))
  const [last] = await tx
    .select({ id: membershipChanges.id })
    .from(membershipChanges)
    .where(and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.sub, sub), or(sql`${membershipChanges.statusBefore} is distinct from ${membershipChanges.status}`, isOfHold)))
    .orderBy(desc(membershipChanges.changedAt))
    .limit(1)
  return last?.id ?? null
}

/** Somebody stands again as they did after an earlier change, by a new one or by none: whatever a meeting decided that left them so is as it left them. Otherwise it could not be put right any more, though nobody else has changed anything. Which change that was is not known of what was written down before it was kept: nothing is done then. */
export const standsAs = async (tx: Transaction, { tenant, sub }: Pick<Member, 'tenant' | 'sub'>, before: string | null | undefined): Promise<void> => {
  if (before === undefined) return
  const now = await lastChange(tx, { tenant, sub })
  if (now === before) return
  const { done } = meetingResults
  await tx
    .update(meetingResults)
    .set({ done: sql`jsonb_set(${done}, '{left}', ${JSON.stringify(now)}::jsonb)` })
    .where(and(eq(meetingResults.tenant, tenant), sql`${done} ->> 'sub' = ${sub}`, sql`(case when ${done} ? 'left' then ${done} ->> 'left' else ${done} ->> 'change' end) is not distinct from ${before}`))
}

/** The day it is, by which a hold ends as it begins. */
const today = sql`(now() at time zone 'utc')::date`
const isDue = (tenant: string, sub?: string) => and(eq(members.tenant, tenant), eq(members.status, 'suspended'), lte(members.heldUntil, today), sub === undefined ? undefined : eq(members.sub, sub))

/** The sites on which somebody's hold is over, and nobody has seen to it. */
export const whereHoldsAreOver = async (): Promise<string[]> =>
  (await (await db()).selectDistinct({ tenant: members.tenant }).from(members).where(and(eq(members.status, 'suspended'), lte(members.heldUntil, today)))).map(({ tenant }) => tenant)

/** Have whoever's hold is over be what they were before: everybody, or one of them. */
export const endHolds = async (tenant: string, only?: string): Promise<void> => {
  const database = await db()
  const due = await database.select({ sub: members.sub }).from(members).where(isDue(tenant, only))
  if (due.length === 0) return
  await database.transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    for (const { sub } of due) {
      // It can have been lifted, or made longer, just now.
      const [still] = await tx.select({ sub: members.sub }).from(members).where(isDue(tenant, sub))
      const [member] = still ? await membersAmong(tx, tenant, [sub]) : []
      if (!member) continue
      const { status, meeting } = await beforeHold(tx, member)
      // That it ends is part of what was decided, and nobody's change since.
      const last = await lastChange(tx, member)
      await changeStanding(tx, member, { ...member, status }, 'meeting', { meeting }, { byItself: true })
      await standsAs(tx, member, last)
    }
  })
}

/** Somebody as they are today: a hold that was until today is over. */
export const asToday = async (member: Member): Promise<Member> => {
  if (member.status !== 'suspended' || member.heldUntil === null || member.heldUntil > new Date().toISOString().slice(0, 10)) return member
  await endHolds(member.tenant, member.sub)
  const [now] = await (await db()).select().from(members).where(and(eq(members.tenant, member.tenant), eq(members.sub, member.sub)))
  return now ?? member
}

/** How often it is looked for, for each site. */
const LOOK_AGAIN_MS = 60_000
const looked = new Map<string, number>()

/** The same as anybody comes by, once they have their answer. It never throws. */
export const endHoldsAfter = async (tenant: string): Promise<void> => {
  if (Date.now() - (looked.get(tenant) ?? 0) < LOOK_AGAIN_MS) return
  if (looked.size > 1000) looked.clear()
  looked.set(tenant, Date.now())
  await endHolds(tenant).catch((error: unknown) => console.error('[members] whose hold is over could not be looked for', error))
}
