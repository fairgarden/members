import { and, eq, inArray } from 'drizzle-orm'
import { officeNames } from './committee-names.ts'
import { asksAt, committeesHere, rolesWith, sinceWhen, step, type Committee, type Since } from './committees.ts'
import { db } from './db.ts'
import { calledBy } from './listing.ts'
import type { Member } from './members.ts'
import { isInGoodStanding, othersWhoConfirm } from './membership.ts'
import { mayBeOnCommittee, mayConfirm, type OnCommittee, type Purpose } from './policy.ts'
import { members } from './schema.ts'
import { isSameCommittee, isSeated, type Named } from './seats.ts'
import type { Site } from './site.ts'
import { isAmong, sitting, type Sitting } from './sitting.ts'
import { STANDING } from './standing.ts'

/**
 * The committees as members see them: what each does, who is on it and who
 * heads it, and what whoever is looking can do about it. Who is on one is
 * there for whoever may see the list of members, whatever each shows of their
 * roles: the others have to know whom to ask. Like the list, this names nobody
 * by their account.
 */

/** Somebody on a committee, or who asks to be. */
export interface Seen {
  /** What their page goes by. */
  id: string
  username: string | null
  /** What they go by, or null where they gave no name. */
  name: string | null
  isYou: boolean
}

/** How whoever is looking is on a committee. */
export interface Yours {
  heads: boolean
  /** They hold a position on it, as whoever heads it does, which is not for them to give up here. */
  isByPosition: boolean
  since: Since | undefined
}

export interface CommitteeListed extends Committee {
  /** Null for whoever may not see the list of members. */
  heads: Seen[] | null
  /** Everybody else on it. Null as above. */
  others: Seen[] | null
  /** Whether somebody heads it, whom one can ask. */
  isHeaded: boolean
  /** It has the name of an office: nobody joins it, as they would have the rights of that. */
  isOffice: boolean
  yours: Yours | null
  /** Set where whoever is looking asked to be on it. */
  ask: 'waiting' | 'declined' | null
  /** Who asks to be on it, where that is for whoever is looking to answer: whoever has waited longest first. */
  asks: Asking[]
}

/** Somebody who asks to be on a committee, and whether the documents let them. */
export interface Asking extends Seen, OnCommittee {}

type Somebody = Pick<Member, 'id' | 'username' | 'sub' | 'nickname' | 'name' | 'status' | 'roles' | 'positions' | 'joinedAt'>
interface Seated extends Somebody {
  seats: Sitting
}

/** Everybody who can be on something: whoever is on hold is on nothing. */
const everybodySeated = async (site: Site): Promise<Seated[]> => {
  const people: Somebody[] = await (await db())
    .select({ id: members.id, username: members.username, sub: members.sub, nickname: members.nickname, name: members.name, status: members.status, roles: members.roles, positions: members.positions, joinedAt: members.joinedAt })
    .from(members)
    .where(and(eq(members.tenant, site.tenant), inArray(members.status, [...STANDING])))
  const seatsOf = sitting(site)
  return Promise.all(people.map(async (one) => ({ ...one, seats: await seatsOf(one.roles) })))
}

/** Whether what somebody asks of a committee is for a member to answer: whoever heads it, and where nobody does, whoever may let people in. */
const answers = (committee: Committee, people: readonly Seated[], sub: string, confirms: boolean): boolean => {
  const heads = people.filter(({ seats }) => isAmong(seats.chairs, committee))
  return heads.length > 0 ? heads.some((one) => one.sub === sub) : confirms
}

/** Who is looking: whether they may let people in, and whether they may see the list. */
export interface Looking {
  sub: string
  confirms: boolean
  seesList: boolean
}

/** Every committee there is: first those that whoever is looking is on, or asked to join, then the others, each in the order that their names come in a language. */
export const committeesFor = async (site: Site, { sub, confirms, seesList }: Looking, locale: string): Promise<CommitteeListed[]> => {
  const [all, people, since, asked] = await Promise.all([committeesHere(site), everybodySeated(site), sinceWhen(site.tenant), asksAt(site.tenant)])
  const { compare } = new Intl.Collator(locale, { numeric: true })
  const isNamedAsOffice = officeNames(site)
  const seen = (one: Seated): Seen => ({ id: one.id, username: one.username, name: calledBy(one), isYou: one.sub === sub })
  const inOrder = (some: readonly Seated[]) =>
    some.map(seen).sort((one, other) => Number(one.name === null) - Number(other.name === null) || compare(one.name ?? '', other.name ?? '') || (one.id < other.id ? -1 : 1))
  const listed = await Promise.all(
    all.map(async (committee): Promise<CommitteeListed> => {
      const heads = people.filter(({ seats }) => isAmong(seats.chairs, committee))
      const others = people.filter((one) => !heads.includes(one) && isAmong(one.seats.bodies, committee))
      const you = [...heads, ...others].find((one) => one.sub === sub)
      // Where that can't be told just now, nobody joins either.
      const isOffice = (await isNamedAsOffice(committee)) !== false
      const theirs = isOffice ? [] : asked.filter((one) => isSameCommittee(one.committee, committee))
      const ask = theirs.find((one) => one.sub === sub)
      const asking = answers(committee, people, sub, confirms) ? theirs.flatMap((one) => (one.declinedAt === null ? people.filter((person) => person.sub === one.sub && person.sub !== sub) : [])) : []
      return {
        ...committee,
        joining: isOffice ? null : committee.joining,
        isOffice,
        heads: seesList ? inOrder(heads) : null,
        others: seesList ? inOrder(others) : null,
        isHeaded: heads.length > 0,
        yours: you ? { heads: heads.includes(you), isByPosition: heads.includes(you) || !(isSeated(you, committee) ?? since(committee, sub) !== undefined), since: since(committee, sub) } : null,
        ask: !ask || you ? null : ask.declinedAt === null ? 'waiting' : 'declined',
        asks: await Promise.all(asking.map(async (one) => ({ ...seen(one), ...(await mayJoin(site, one, 'Preview')) }))),
      }
    })
  )
  const isTheirs = ({ yours, ask }: CommitteeListed) => Number(yours !== null || ask !== null)
  return listed.sort((one, other) => isTheirs(other) - isTheirs(one) || compare(one.name, other.name))
}

/** Who waits for a member's answer about a committee, and which one was asked for first. */
export interface CommitteeAsks {
  /** How many people. */
  waiting: number
  /** What the first of the committees goes by. */
  first: string | null
  /** Where it is one person, who gave a name: that, and what the committee is called, without a “the” before it. */
  only: { name: string; committee: string } | null
}

export const NOBODY_ASKS: CommitteeAsks = { waiting: 0, first: null, only: null }

export const committeeAsksFor = async (site: Site, sub: string, confirms: boolean): Promise<CommitteeAsks> => {
  const asked = (await asksAt(site.tenant)).filter((one) => one.declinedAt === null && one.sub !== sub)
  if (asked.length === 0) return NOBODY_ASKS
  const [all, people] = await Promise.all([committeesHere(site), everybodySeated(site)])
  const theirs = asked.flatMap((one) => {
    const committee = all.find((other) => isSameCommittee(one.committee, other))
    const person = people.find((somebody) => somebody.sub === one.sub)
    return committee && person && answers(committee, people, sub, confirms) ? [{ committee, person }] : []
  })
  if (theirs.length === 0) return NOBODY_ASKS
  const [{ committee, person }] = theirs
  const waiting = new Set(theirs.map((one) => one.person.sub)).size
  const name = calledBy(person)
  return { waiting, first: committee.id, only: waiting === 1 && name ? { name, committee: committee.name.replace(/^the\s+/i, '') } : null }
}

/** Whether a member may be on a committee, by what is known of them here, and what the documents want of them first. */
export const mayJoin = async (site: Site, member: Pick<Member, 'sub' | 'status' | 'joinedAt'>, purpose: Purpose): Promise<OnCommittee> => {
  const isGood = await isInGoodStanding(site, member)
  return (await mayBeOnCommittee(site, member, isGood === undefined ? {} : { 'in-good-standing': isGood }, purpose)) ?? { isAllowed: false, reasons: [], first: [] }
}

/** Whether a member may let people in by being on a committee alone, with nobody else who may: once they left it, nobody could any more. */
export const isLastByCommittee = async (site: Site, { sub, roles, positions }: Pick<Member, 'sub' | 'roles' | 'positions'>, committee: Named): Promise<boolean> => {
  if (!(await mayConfirm(site, { sub, roles }, 'Preview')) || (await mayConfirm(site, { sub, roles: rolesWith({ roles, positions }, committee, false) }, 'Preview'))) return false
  return (await othersWhoConfirm(site, sub)).length === 0
}

/** Leave a committee: `last` where that can't be yet, as above. Of two who leave it at once, neither is the last before, so that is looked at once more after, and whoever finds it so is on it again. */
export const leave = async (site: Site, member: Pick<Member, 'sub' | 'roles' | 'positions'>, committee: Named): Promise<'done' | 'last'> => {
  const { tenant } = site
  const { sub } = member
  const mightBeLast = await mayConfirm(site, member, 'Preview')
  if (mightBeLast && (await isLastByCommittee(site, member, committee))) return 'last'
  const became = await step(tenant, committee, sub, false, { how: 'self', by: sub })
  if (!mightBeLast || became !== 'done' || (await mayConfirm(site, { sub, roles: rolesWith(member, committee, false) }, 'Preview')) || (await othersWhoConfirm(site, sub)).length > 0) return 'done'
  await step(tenant, committee, sub, true, { how: 'self', by: sub })
  return 'last'
}
