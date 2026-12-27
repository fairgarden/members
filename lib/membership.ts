import { and, desc, eq, gte, inArray, isNull, sql } from 'drizzle-orm'
import { db } from './db.ts'
import { duesStandOf, namesOf } from './dues.ts'
import type { Stand } from './dues-ways.ts'
import type { Somebody } from './hours.ts'
import { calledBy } from './listing.ts'
import { findMember, type Member } from './members.ts'
import { broughtBy, decideStanding, duesSaid, mayConfirm, rolesSaid, type Right, type StandingAsk, type StandingFacts } from './policy.ts'
import { rolesFrom } from './roles.ts'
import { hours, members, membershipChanges } from './schema.ts'
import { signInAgain } from './signals.ts'
import type { Site } from './site.ts'
import { inStanding, STANDING } from './standing.ts'

/**
 * What a member is here: their roles, as the organization calls them, and
 * their status. Whoever may let people in changes both, of anybody but
 * themselves, and says why. Each change is kept, and the member reads it.
 */

export const STATUSES = ['active', 'probationary', 'lapsed', 'suspended'] as const satisfies Member['status'][]
export const isStatus = (value: unknown): value is Member['status'] => (STATUSES as readonly unknown[]).includes(value)

/** A role, and what it lets somebody do here. */
export interface RoleBrings {
  role: string
  rights: Right[]
}

/** What each of some roles lets somebody do here, by the documents. */
export const broughtByEach = (site: Site, roles: readonly string[]): Promise<RoleBrings[]> => Promise.all(roles.map(async (role) => ({ role, rights: await broughtBy(site, role) })))

/** What a form said that some roles bring, sent along with it: whoever picks one goes by that. */
export const saidOf = (roles: readonly RoleBrings[]): string => JSON.stringify(roles.filter(({ rights }) => rights.length > 0).map(({ role, rights }) => [role.toLowerCase(), ...rights]))
export const saidIn = (sent: unknown): Map<string, string[]> => {
  try {
    const all: unknown = JSON.parse(String(sent).slice(0, 100_000))
    return new Map((Array.isArray(all) ? all : []).flatMap((one) => (Array.isArray(one) ? [[String(one[0]), one.slice(1).map(String)]] : [])))
  } catch {
    return new Map()
  }
}

/** What somebody is, to tell whether it was changed since a form was drawn. */
export const standingKey = ({ status, roles }: Pick<Member, 'status' | 'roles'>): string => JSON.stringify([status, [...roles].sort()])

/** Every role that somebody has or had here, and those that the documents name: to pick from. */
export const rolesHere = async (site: Site, locale: string): Promise<string[]> => {
  const database = await db()
  const [held, before, said] = await Promise.all([
    database.select({ roles: members.roles }).from(members).where(eq(members.tenant, site.tenant)),
    database.select({ roles: membershipChanges.rolesBefore }).from(membershipChanges).where(eq(membershipChanges.tenant, site.tenant)),
    rolesSaid(site),
  ])
  const all = [...held, ...before].flatMap(({ roles }) => roles)
  return [...new Map([...said, ...all].map((role) => [role.toLowerCase(), role])).values()].sort(new Intl.Collator(locale, { numeric: true }).compare)
}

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
 * Change what a member is, and end their sessions in the other services, which
 * know them as they were. One change at a time on a site: whoever makes it may
 * still let people in as it is made. As nobody changes their own, there is
 * always somebody left who may, whoever takes that from whom: of two who take
 * it from each other at once, the second no longer may.
 */
export const changeMembership = async (site: Site, by: string, sub: string, to: { status: Member['status']; roles: readonly string[]; because: string }, drawn: string): Promise<Changed> => {
  const { tenant } = site
  if (by === sub) return 'own'
  const roles = rolesFrom(to.roles)
  for (let tries = 0; tries < 3; tries += 1) {
    const actor = await findMember(tenant, by)
    if (!actor || !inStanding(actor) || !(await mayConfirm(site, actor, 'Confirm'))) return 'not-yours'
    // The documents are not asked in here, which can take a while: whoever asked is looked at again.
    const outcome = await (await db()).transaction(async (tx): Promise<Changed | 'again' | 'same'> => {
      await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`members changes ${tenant}`}, 0))`)
      const people = await tx.select().from(members).where(and(eq(members.tenant, tenant), inArray(members.sub, [by, sub]))).orderBy(members.sub).for('update')
      const [now, theirs] = [by, sub].map((one) => people.find((member) => member.sub === one))
      if (!now || standingKey(now) !== standingKey(actor)) return 'again'
      if (!theirs) return 'gone'
      if (standingKey(theirs) === standingKey({ status: to.status, roles })) return 'same'
      if (standingKey(theirs) !== drawn) return { changed: { status: theirs.status, roles: theirs.roles } }
      await tx.update(members).set({ status: to.status, roles, updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
      await tx.insert(membershipChanges).values({ tenant, sub, statusBefore: theirs.status, status: to.status, rolesBefore: theirs.roles, roles, because: to.because, changedBy: by })
      return 'done'
    })
    if (outcome === 'again') continue
    if (outcome === 'done') await signInAgain(site, sub)
    return outcome === 'same' ? 'done' : outcome
  }
  return 'not-yours'
}

/** One time somebody's roles or status changed. */
export interface MembershipChange {
  id: string
  statusBefore: Member['status']
  status: Member['status']
  added: string[]
  taken: string[]
  because: string | null
  /** By a member, by whoever runs this service, or by the list that the organization was set up with. */
  through: 'member' | 'operator' | 'list'
  by: Somebody
  at: Date
}

/** All that changed of what somebody is, the last first: for them, and for whoever may let people in. */
export const changesOf = async (tenant: string, sub: string): Promise<MembershipChange[]> => {
  const found = await (await db()).select().from(membershipChanges).where(and(eq(membershipChanges.tenant, tenant), eq(membershipChanges.sub, sub))).orderBy(desc(membershipChanges.changedAt))
  const named = await namesOf(tenant, found.flatMap(({ changedBy }) => changedBy ?? []))
  return found.map(({ id, statusBefore, status, rolesBefore, roles, because, through, changedBy, changedAt }) => ({
    id,
    statusBefore,
    status,
    added: roles.filter((role) => !rolesBefore.includes(role)),
    taken: rolesBefore.filter((role) => !roles.includes(role)),
    because,
    through,
    by: changedBy === null ? { name: null } : named(changedBy),
    at: changedAt,
  }))
}

/** What the record of dues tells of good standing, and how they stand in it. Nothing is told where nothing is recorded, or something else was agreed: whether that will do is for people to say. */
const duesTold = async (site: Site, member: Pick<Member, 'sub' | 'joinedAt'>): Promise<{ told: StandingFacts; dues?: Stand['state'] }> => {
  const said = await duesSaid(site, member.joinedAt)
  if (!said) return { told: {} }
  const { state, isPaid, isUpToDate } = (await duesStandOf(site.tenant, member, said)).stand
  const isWaived = state === 'waived'
  return {
    told: {
      ...(isPaid === undefined ? {} : { 'dues-paid': isPaid }),
      ...(isUpToDate === undefined ? {} : { 'dues-up-to-date': isUpToDate }),
      ...(state === 'none' || state === 'arranged' || state === 'settled' ? {} : { 'dues-waived': isWaived, 'dues-waived-by-executive': isWaived }),
    },
    dues: state,
  }
}

/** Minutes somebody volunteered in the past 12 months, which is what the documents go by here. */
const minutesLately = async (tenant: string, sub: string): Promise<number> => {
  const [row] = await (await db())
    .select({ minutes: sql<number>`coalesce(sum(${hours.minutes}), 0)::int` })
    .from(hours)
    .where(and(eq(hours.tenant, tenant), eq(hours.sub, sub), isNull(hours.struckAt), gte(hours.day, sql`(now() at time zone 'utc' - interval '12 months')::date`)))
  return row.minutes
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
