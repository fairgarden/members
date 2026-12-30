import { and, desc, eq, gt, inArray, isNull, sql } from 'drizzle-orm'
import { db } from './db.ts'
import { askOf, duesStandOf, everybodysDues, namesOf } from './dues.ts'
import type { Stand } from './dues-ways.ts'
import { writeTo } from './emails.ts'
import { everybodysHours, hoursIn } from './hours.ts'
import { dayNow, minutesOf, monthOf, together, yearNow } from './hours-written.ts'
import type { Member } from './members.ts'
import { duesSaid, newcomersTime, shareFor } from './policy.ts'
import type { Reminder, ReminderAbout, ReminderWords } from './reminder-written.ts'
import { members, reminders } from './schema.ts'
import { shareIn } from './shares.ts'
import type { Site } from './site.ts'
import { STANDING } from './standing.ts'

/**
 * A line on a member's first page from whoever keeps the hours or the dues,
 * and an email with it where a service delivers those: see `emails.ts`. Never more than one a month about the
 * same thing. It goes as the thing is done, as the year is over, or as they
 * put it away.
 */

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i
const LATELY = sql`now() - interval '1 month'`

/** When each member was last reminded of something, where that is less than a month ago: by what their page goes by. */
export const remindedLately = async (tenant: string, about: ReminderAbout): Promise<Map<string, Date>> => {
  const found = await (await db()).select({ id: members.id, at: reminders.sentAt }).from(reminders).innerJoin(members, and(eq(members.tenant, reminders.tenant), eq(members.sub, reminders.sub))).where(and(eq(reminders.tenant, tenant), eq(reminders.about, about), gt(reminders.sentAt, LATELY))).orderBy(reminders.sentAt)
  return new Map(found.map(({ id, at }) => [id, at]))
}

/** Somebody who can be reminded, by their page's `id` and by name. */
export interface Left {
  id: string
  name: string | null
  /** Some of it is written down as done, or paid, already. */
  isBegun: boolean
  /** Nothing says that it is due by now: whoever sends one is who knows. */
  isForThemToSay: boolean
}

/** Of dues, somebody can be reminded once anything is due that is not settled; and where the documents don't say when it is, as long as it is not. */
const isLeft = ({ isOpen, isUntimed }: Stand): boolean => isOpen || isUntimed
/** Some of it is paid: what was let go or agreed on is not. */
const isBegun = ({ state }: Stand): boolean => state === 'part' || state === 'so-far'

/** Who has something left of it this year that they can be reminded of, but for whoever is looking, who asked for another arrangement, and who is on hold. The hours of a year are left until it is over. */
export const leftOf = async (site: Site, member: Member, about: ReminderAbout, locale: string): Promise<Left[]> => {
  if (about === 'dues') {
    const said = await duesSaid(site)
    const people = said ? await everybodysDues(site.tenant, said, newcomersTime(site), locale, yearNow(), false) : []
    return people.flatMap(({ id, sub, name, stand, isAsking }) => (sub === member.sub || isAsking || !isLeft(stand) ? [] : [{ id, name, isBegun: isBegun(stand), isForThemToSay: !stand.isOpen }]))
  }
  const left: Left[] = []
  for (const { id, name, isYou, status, year } of await everybodysHours(site.tenant, member, locale, yearNow(), monthOf(dayNow()))) {
    // Nothing is asked of somebody who is on hold.
    if (!isYou && shareIn(await shareFor(site, { status }, 'year', year)) === 'left') left.push({ id, name, isBegun: together(year) > 0, isForThemToSay: true })
  }
  return left
}

/** Send one to each of these members, by their `id`: not to whoever sends it, nor to anybody who had one lately. Says how many went. */
export const sendReminders = async (tenant: string, by: string, { to, about, words, line }: { to: readonly string[]; about: ReminderAbout; words: ReminderWords; line: string | null }): Promise<number> =>
  (await db()).transaction(async (tx) => {
    const known = to.filter((id) => UUID.test(id))
    if (known.length === 0) return 0
    // Held while they are looked up, in one order whoever sends: two who send at once send one between them.
    const people = await tx.select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), inArray(members.id, known), inArray(members.status, [...STANDING]))).orderBy(members.sub).for('no key update')
    const had = new Set((await tx.select({ sub: reminders.sub }).from(reminders).where(and(eq(reminders.tenant, tenant), eq(reminders.about, about), gt(reminders.sentAt, LATELY)))).map(({ sub }) => sub))
    const left = people.filter(({ sub }) => sub !== by && !had.has(sub))
    if (left.length === 0) return 0
    const sent = await tx.insert(reminders).values(left.map(({ sub }) => ({ tenant, sub, about, year: yearNow(), words, line, sentBy: by }))).returning({ id: reminders.id, sub: reminders.sub })
    await writeTo(tx, tenant, sent.map(({ id, sub }) => ({ sub, about: { what: 'reminder', reminder: id } })))
    return sent.length
  })

/** Whether anything is written down of what somebody is reminded of. Undefined where there is nothing left of it, or they asked for another arrangement, and it is for somebody else to answer. Where that can't be told, there is. */
const begunOf = async (site: Site, member: Pick<Member, 'sub' | 'status' | 'joinedAt'>, about: ReminderAbout, year: number): Promise<boolean | undefined> => {
  if (about === 'dues') {
    const said = await duesSaid(site, member.joinedAt)
    if (!said || (await askOf(site.tenant, member.sub, year)) !== undefined) return undefined
    const { stand } = await duesStandOf(site.tenant, member, said, year)
    return isLeft(stand) ? isBegun(stand) : undefined
  }
  const minutes = minutesOf(await hoursIn(site.tenant, member.sub, year))
  return shareIn(await shareFor(site, member, 'year', minutes)) === 'met' ? undefined : together(minutes) > 0
}

/** What somebody is reminded of on their first page, the last of each. */
export const remindersFor = async (site: Site, member: Pick<Member, 'sub' | 'status' | 'joinedAt'>): Promise<Reminder[]> => {
  const year = yearNow()
  const found = await (await db())
    .select()
    .from(reminders)
    .where(and(eq(reminders.tenant, site.tenant), eq(reminders.sub, member.sub), eq(reminders.year, year), isNull(reminders.putAwayAt)))
    .orderBy(desc(reminders.sentAt))
  const last = [...new Map(found.toReversed().map((one) => [one.about, one])).values()]
  const begun = await Promise.all(last.map(({ about }) => begunOf(site, member, about, year)))
  const named = await namesOf(site.tenant, last.map(({ sentBy }) => sentBy))
  return last.flatMap(({ id, about, words, line, sentBy, sentAt }, index) => {
    const has = begun[index]
    return has === undefined ? [] : [{ id, about, words, isBegun: has, line, by: named(sentBy).name, sentAt }]
  })
}

/** Their own, and every earlier one about the same: none of those comes back in its place. */
export const putAway = async (tenant: string, sub: string, id: string): Promise<void> => {
  if (!UUID.test(id)) return
  const theirs = and(eq(reminders.tenant, tenant), eq(reminders.sub, sub))
  const database = await db()
  const [one] = await database.select({ about: reminders.about, sentAt: reminders.sentAt }).from(reminders).where(and(theirs, eq(reminders.id, id)))
  if (one) await database.update(reminders).set({ putAwayAt: sql`now()` }).where(and(theirs, eq(reminders.about, one.about), isNull(reminders.putAwayAt), sql`${reminders.sentAt} <= (select sent_at from members_reminders where tenant = ${tenant} and id = ${id})`))
}
