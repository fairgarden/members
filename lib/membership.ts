import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { oneAtATime } from './changes.ts'
import { officeNames } from './committee-names.ts'
import { committeesHere, isOnIt, membersAmong, stepIn } from './committees.ts'
import { db } from './db.ts'
import { duesStandOf, namesOf } from './dues.ts'
import type { Stand } from './dues-ways.ts'
import { changeStanding } from './holds.ts'
import type { Somebody } from './hours.ts'
import { calledBy } from './listing.ts'
import { findMember, type Member } from './members.ts'
import { broughtBy, decideStanding, duesSaid, inGoodStanding, mayConfirm, type Right, type StandingAsk, type StandingFacts } from './policy.ts'
import { hours, members, membershipChanges, type HeldMeeting } from './schema.ts'
import type { Named } from './seats.ts'
import type { Site } from './site.ts'
import { inStanding, STANDING } from './standing.ts'

/**
 * What a member is here: their status, and the committees they are on. Whoever
 * may let people in changes both, of anybody but themselves, and says why.
 * Each change is kept, and the member reads it. Which positions they hold is
 * nobody's to change here: see `positions.ts`.
 */

export const STATUSES = ['active', 'probationary', 'lapsed', 'suspended'] as const satisfies Member['status'][]
export const isStatus = (value: unknown): value is Member['status'] => (STATUSES as readonly unknown[]).includes(value)

/** A committee, whether a member is on it, and what being on it lets somebody do here, by the documents. */
export interface CommitteeOffered extends Named {
  isOn: boolean
  rights: Right[]
  /** It has the name of an office, whose rights whoever is on it has: nobody is put on it, and whoever is on it can be taken off. */
  isOffice: boolean
}

/** The committees there are, for whoever says which of them a member is on, in the order that their names come in a language. */
export const committeesOffered = async (site: Site, member: Pick<Member, 'sub' | 'roles' | 'positions'> | undefined, locale: string): Promise<CommitteeOffered[]> => {
  const { compare } = new Intl.Collator(locale, { numeric: true })
  const [database, isNamedAsOffice] = [await db(), officeNames(site)]
  const all = await Promise.all(
    (await committeesHere(site)).map(async ({ id, name }): Promise<CommitteeOffered> => {
      const [isOn, rights, isOffice] = await Promise.all([member ? isOnIt(database, site.tenant, member, { id, name }) : false, broughtBy(site, name), isNamedAsOffice({ id, name })])
      return { id, name, isOn, rights, isOffice: isOffice !== false }
    })
  )
  return all.sort((one, other) => compare(one.name, other.name))
}

/** Which committees a form had, and what it said that being on each brings, sent along with it: whoever saves it says nothing of any other, and whoever picks one goes by that. */
export const saidOf = (committees: readonly Pick<CommitteeOffered, 'id' | 'rights'>[]): string => JSON.stringify(committees.map(({ id, rights }) => [id, ...rights]))
export const saidIn = (sent: unknown): Map<string, string[]> => {
  try {
    const said = JSON.parse(String(sent ?? '')) as unknown
    return new Map(Array.isArray(said) ? said.filter((one): one is string[] => Array.isArray(one) && one.every((part) => typeof part === 'string')).map(([id, ...rights]) => [id, rights]) : [])
  } catch {
    return new Map()
  }
}

/** What somebody is, to tell whether it was changed since a form was drawn. */
export const standingKey = ({ status, roles }: Pick<Member, 'status' | 'roles'>): string => JSON.stringify([status, [...roles].sort()])

/** Everybody else who may let people in, by the name they go by. */
export const othersWhoConfirm = async (site: Site, sub: string): Promise<Somebody[]> => {
  const people = await (await db()).select().from(members).where(and(eq(members.tenant, site.tenant), inArray(members.status, [...STANDING])))
  const asked = new Map<string, Promise<boolean>>()
  const may = await Promise.all(
    people.map((member) => {
      if (member.sub === sub || member.roles.length === 0) return false
      // Two with the same roles may do the same.
      const key = standingKey(member)
      const answer = asked.get(key) ?? mayConfirm(site, member, 'Preview')
      asked.set(key, answer)
      return answer
    })
  )
  return people.filter((_, index) => may[index]).map((member) => ({ name: calledBy(member) }))
}

/** What became of it: `own` for somebody who would change their own, `not-yours` where they may not let people in, or no longer; and how the member stands instead, where that is not as the form had it. */
export type Changed = 'done' | 'own' | 'not-yours' | 'gone' | { changed: Pick<Member, 'status' | 'roles'> }

/**
 * Change a member's status and which committees they are on, and end their
 * sessions in the other services, which know them as they were. Of the
 * committees, those in `all` that are not in `on` are left, and any others
 * stay as they are. One change at a time on a site: whoever makes it may
 * still let people in as it is made. As nobody changes their own, there is
 * always somebody left who may, whoever takes that from whom: of two who take
 * it from each other at once, the second no longer may.
 */
export const changeMembership = async (site: Site, by: string, sub: string, { status, all, on, because }: { status: Member['status']; all: readonly Named[]; on: readonly string[]; because: string }, drawn: string): Promise<Changed> => {
  const { tenant } = site
  if (by === sub) return 'own'
  for (let tries = 0; tries < 3; tries += 1) {
    const actor = await findMember(tenant, by)
    if (!actor || !inStanding(actor) || !(await mayConfirm(site, actor, 'Confirm'))) return 'not-yours'
    // The documents are not asked in here, which can take a while: whoever asked is looked at again.
    const outcome = await (await db()).transaction(async (tx): Promise<Changed | 'again'> => {
      await oneAtATime(tx, tenant)
      const people = await membersAmong(tx, tenant, [by, sub])
      const [now, theirs] = [by, sub].map((one) => people.find((member) => member.sub === one))
      if (!now || standingKey(now) !== standingKey(actor)) return 'again'
      if (!theirs) return 'gone'
      const steps: Named[] = []
      for (const committee of all) if ((await isOnIt(tx, tenant, theirs, committee)) !== on.includes(committee.id)) steps.push(committee)
      if (status === theirs.status && steps.length === 0) return 'done'
      if (standingKey(theirs) !== drawn) return { changed: { status: theirs.status, roles: theirs.roles } }
      let after: Member = { ...theirs, status }
      for (const committee of steps) after = { ...after, roles: (await stepIn(tx, tenant, committee, after, on.includes(committee.id), { how: 'keeper', by })) ?? after.roles }
      await changeStanding(tx, theirs, after, 'member', { because, changedBy: by })
      return 'done'
    })
    if (outcome !== 'again') return outcome
  }
  return 'not-yours'
}

/** One time somebody's roles or status changed. */
export interface MembershipChange {
  id: string
  /** Null where they were no member before it. */
  statusBefore: Member['status'] | null
  status: Member['status']
  added: string[]
  taken: string[]
  because: string | null
  /** The day that a hold ends by itself, where one was said. */
  until: string | null
  /** By another member, by whoever runs this service, by the list that the organization was set up with, by a meeting, by themselves, or by whoever gave or ended a position in the id service. */
  through: (typeof membershipChanges.$inferSelect)['through']
  by: Somebody
  meeting: HeldMeeting | null
  at: Date
}

/** All that changed of what somebody is, the last first: for them, and for whoever may let people in. */
export const changesOf = async (tenant: string, sub: string): Promise<MembershipChange[]> => {
  const found = await (await db()).select().from(membershipChanges).where(and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.sub, sub))).orderBy(desc(membershipChanges.changedAt))
  const named = await namesOf(tenant, found.flatMap(({ changedBy }) => changedBy ?? []))
  return found.map(({ id, statusBefore, status, rolesBefore, roles, because, until, through, changedBy, meeting, changedAt }) => ({
    id,
    statusBefore,
    status,
    added: roles.filter((role) => !rolesBefore.includes(role)),
    taken: rolesBefore.filter((role) => !roles.includes(role)),
    because,
    until,
    through,
    by: changedBy === null ? { name: null } : named(changedBy),
    meeting,
    at: changedAt,
  }))
}

/** What the record of somebody's dues tells of good standing. Nothing is told where nothing is recorded, or something else was agreed: whether that will do is for people to say. */
export const toldOfDues = ({ state, isPaid, isUpToDate }: Stand): StandingFacts => {
  const isWaived = state === 'waived'
  return {
    ...(isPaid === undefined ? {} : { 'dues-paid': isPaid }),
    ...(isUpToDate === undefined ? {} : { 'dues-up-to-date': isUpToDate }),
    ...(state === 'none' || state === 'arranged' || state === 'settled' ? {} : { 'dues-waived': isWaived, 'dues-waived-by-executive': isWaived }),
  }
}

/** The same of a member, and how they stand in it. */
const duesTold = async (site: Site, member: Pick<Member, 'sub' | 'joinedAt'>): Promise<{ told: StandingFacts; dues?: Stand['state'] }> => {
  const said = await duesSaid(site, member.joinedAt)
  if (!said) return { told: {} }
  const { stand } = await duesStandOf(site.tenant, member, said)
  return { told: toldOfDues(stand), dues: stand.state }
}

/** Minutes that count of the past 12 months, which is what the documents go by here. */
const lately = (tenant: string) => and(eq(hours.tenant, tenant), isNull(hours.struckAt), gte(hours.day, sql`(now() at time zone 'utc' - interval '12 months')::date`))
const minutesSum = sql<number>`coalesce(sum(${hours.minutes}), 0)::int`

/** The minutes somebody volunteered in them. */
const minutesLately = async (tenant: string, sub: string): Promise<number> => {
  const [row] = await (await db()).select({ minutes: minutesSum }).from(hours).where(and(lately(tenant), eq(hours.sub, sub)))
  return row.minutes
}

/** The same of everybody who volunteered any, by their account. */
export const everybodysMinutesLately = async (tenant: string): Promise<Map<string, number>> => {
  const found = await (await db()).select({ sub: hours.sub, minutes: minutesSum }).from(hours).where(lately(tenant)).groupBy(hours.sub)
  return new Map(found.map(({ sub, minutes }) => [sub, minutes]))
}

/** Whether a member is in good standing, by what is known here. Undefined where that turns on something else. */
export const isInGoodStanding = async (site: Site, member: Pick<Member, 'sub' | 'status' | 'joinedAt'>): Promise<boolean | undefined> => {
  if (!inStanding(member)) return false
  const [{ told }, minutes, isGood] = await Promise.all([duesTold(site, member), minutesLately(site.tenant, member.sub), inGoodStanding(site)])
  return isGood({ ...told, 'member-hours': minutes / 60 })
}

/**
 * How a member stands against what the documents ask of one in good standing.
 * It changes nothing by itself. `seesDues` is whether whoever is looking may
 * know of their dues, as they do of their own: without, that is as unknown
 * as anything else that is not kept here. With it, what goes by them and can't
 * be told by them has how they stand.
 */
export const goodStandingOf = async (site: Site, member: Pick<Member, 'sub' | 'status' | 'joinedAt'>, seesDues: boolean): Promise<(StandingAsk & { dues?: Stand['state'] })[] | undefined> => {
  if (!inStanding(member)) return []
  const [{ told, dues }, minutes] = await Promise.all([seesDues ? duesTold(site, member) : { told: {}, dues: undefined }, minutesLately(site.tenant, member.sub)])
  return (await decideStanding(site, told, minutes))?.map((ask) => (dues && ask.isOfDues ? { ...ask, dues } : ask))
}
