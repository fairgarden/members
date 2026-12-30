import { and, count, eq, inArray, isNull } from 'drizzle-orm'
import { db } from './db.ts'
import { everybodysDues } from './dues.ts'
import { endHolds } from './holds.ts'
import { yearNow } from './hours-written.ts'
import type { Member } from './members.ts'
import { everybodysMinutesLately, toldOfDues } from './membership.ts'
import { toldName } from './names.ts'
import { duesSaid, inGoodStanding, newcomersTime, votingSaid, type Facts, type Seats, type VotingAsk } from './policy.ts'
import { members, roll } from './schema.ts'
import { committeeIn, isBody, type Body } from './seats.ts'
import { askedBy, type Review } from './services.ts'
import type { Site } from './site.ts'
import { sitting } from './sitting.ts'
import { STANDING } from './standing.ts'

/**
 * `POST /api/v1alpha1/rosterreviews`: the service that plans meetings, or the
 * one that keeps the documents, asking who sits on something: a committee, the
 * board, or the whole membership. It is told what to call each by, who runs it
 * and who keeps its minutes, and who has a vote. Whoever is on hold is on
 * nothing, and nothing else is told of anybody.
 *
 * Who sits on what is for the organization's documents to say, by the roles
 * each has here. Where they don't, it is read off what the roles are called:
 * see `sitting.ts`.
 */

/** Somebody on it. */
interface Seated {
  /** Their account, as the id service names it. */
  account: string
  /** What they go by to the others; null for one who gave no name. */
  name: string | null
  /** The roles that have to do with this: what puts them on it, or what they are to all the members. */
  positions: string[]
  chairs: boolean
  keepsMinutes: boolean
  votes: boolean
}

interface Roster {
  people: Seated[]
  /** Of the whole membership, how many there are who have made no account yet: nobody can say here who they are. */
  withoutAccount?: number
}

type Somebody = Pick<Member, 'sub' | 'nickname' | 'name' | 'status' | 'roles' | 'joinedAt'>

/** The roles somebody has here. Everything about who sits on what goes by these. */
const rolesOf = (member: Somebody): readonly string[] => member.roles

const DAY_MS = 24 * 60 * 60 * 1000
/** How long somebody has been a member, in what the documents count it in. */
const sinceIn = (unit: string | undefined, joinedAt: Date, now = new Date()): number => {
  const days = Math.max(0, (now.getTime() - joinedAt.getTime()) / DAY_MS)
  if (unit && /^day/i.test(unit)) return Math.floor(days)
  if (unit && /^week/i.test(unit)) return Math.floor(days) / 7
  // By the calendar: a month after January 15 is February 15. What is over of the next one is added as a part of it.
  const whole = (now.getUTCFullYear() - joinedAt.getUTCFullYear()) * 12 + now.getUTCMonth() - joinedAt.getUTCMonth() - (now.getUTCDate() < joinedAt.getUTCDate() ? 1 : 0)
  const last = new Date(joinedAt)
  last.setUTCMonth(joinedAt.getUTCMonth() + whole)
  const months = Math.max(0, whole + Math.min(0.99, Math.max(0, (now.getTime() - last.getTime()) / DAY_MS / 31)))
  return unit && /^year/i.test(unit) ? months / 12 : months
}

/** What is asked about somebody who is there and votes for themselves, on what a meeting usually decides. */
const AT_A_MEETING: Facts = { present: true, 'at-the-meeting': true, 'through-representative': false, 'by-absentee-ballot': false, 'bylaws-amendment': false }

/** Who of these has a vote, by what is known of each here, and only what the documents ask for is looked up. Everybody, where they don't say. */
const votesOf = async (site: Site, people: readonly Somebody[]): Promise<(member: Somebody) => Promise<boolean>> => {
  const voting: VotingAsk | undefined = await votingSaid(site)
  if (!voting || people.length === 0) return async () => true
  const asks = (id: string) => voting.facts.some((fact) => fact.id === id)
  const isOfStanding = ['in-good-standing', 'dues-paid', 'dues-up-to-date', 'dues-waived', 'dues-waived-by-executive', 'member-hours'].some(asks)
  const said = isOfStanding ? await duesSaid(site) : undefined
  const [owed, minutes] = await Promise.all([said ? everybodysDues(site.tenant, said, newcomersTime(site), 'en', yearNow(), false) : [], isOfStanding ? everybodysMinutesLately(site.tenant) : new Map<string, number>()])
  const dues = new Map(owed.map(({ sub, stand }) => [sub, toldOfDues(stand)]))
  const isInGoodStanding = await inGoodStanding(site)
  const unit = voting.facts.find(({ id }) => id === 'time-since-joined')?.unit

  // Two of whom the same is known have a vote, or neither has.
  const standing = new Map<string, Promise<boolean | undefined>>()
  const decided = new Map<string, Promise<boolean>>()
  const once = <Result>(kept: Map<string, Promise<Result>>, facts: Facts, ask: () => Promise<Result>) => {
    const key = JSON.stringify(Object.entries(facts).sort())
    const answer = kept.get(key) ?? ask()
    kept.set(key, answer)
    return answer
  }
  return async (member) => {
    const ofStanding: Facts = isOfStanding ? { ...dues.get(member.sub), 'member-hours': (minutes.get(member.sub) ?? 0) / 60 } : {}
    const isGood = asks('in-good-standing') ? await once(standing, ofStanding, () => isInGoodStanding(ofStanding)) : undefined
    const known: Facts = { ...AT_A_MEETING, ...ofStanding, 'time-since-joined': sinceIn(unit, member.joinedAt), ...(isGood === undefined ? {} : { 'in-good-standing': isGood }) }
    const told = Object.fromEntries(Object.entries(known).filter(([id]) => asks(id)))
    return once(decided, told, () => voting.decide(told))
  }
}

export const rosterOf = async (site: Site, body: Body): Promise<Roster> => {
  const database = await db()
  await endHolds(site.tenant)
  const people: Somebody[] = await database
    .select({ sub: members.sub, nickname: members.nickname, name: members.name, status: members.status, roles: members.roles, joinedAt: members.joinedAt })
    .from(members)
    .where(and(eq(members.tenant, site.tenant), inArray(members.status, [...STANDING])))

  const seats = sitting(site, committeeIn(body))
  const isOf = (those: Seats) => [...those.bodies, ...those.chairs, ...those.keepsMinutes].includes(body)
  const isEverybody = body === 'membership'
  const seated = (
    await Promise.all(
      people.map(async (member) => {
        const roles = rolesOf(member)
        const theirs = await seats(roles)
        if (!isEverybody && !isOf(theirs)) return []
        const each = await Promise.all(roles.map(async (role) => ({ role, seats: await seats([role]) })))
        // Everybody is a member: what tells one from another there is the office they hold.
        const positions = each.filter((one) => isOf(one.seats) || (isEverybody && one.seats.bodies.includes('officers'))).map(({ role }) => role)
        return [{ member, positions, chairs: theirs.chairs.includes(body), keepsMinutes: theirs.keepsMinutes.includes(body), isSaid: theirs.isSaid }]
      })
    )
  ).flat()

  // A committee that has nobody to keep its minutes, by what anybody is called, leaves that to whoever runs it.
  const isLeft = committeeIn(body) !== undefined && !seated.some(({ keepsMinutes }) => keepsMinutes)
  const votes = await votesOf(site, seated.map(({ member }) => member))
  const { compare } = new Intl.Collator('en', { numeric: true })
  const found = await Promise.all(
    seated.map(async ({ member, positions, chairs, keepsMinutes, isSaid }): Promise<Seated> => ({
      account: member.sub,
      name: toldName(member.nickname) ?? toldName(member.name),
      positions,
      chairs,
      keepsMinutes: keepsMinutes || (isLeft && !isSaid && chairs),
      votes: await votes(member),
    }))
  )
  const roster: Roster = { people: found.sort((one, other) => Number(one.name === null) - Number(other.name === null) || compare(one.name ?? '', other.name ?? '') || (one.account < other.account ? -1 : 1)) }
  if (!isEverybody) return roster
  const [{ without }] = await database.select({ without: count() }).from(roll).where(and(eq(roll.tenant, site.tenant), isNull(roll.claimedBy)))
  return { ...roster, withoutAccount: without }
}

const REVIEW: Review<{ body: Body }> = {
  kind: 'RosterReview',
  typ: 'fg-roster+jwt',
  from: ['meetings', 'procedure'],
  read: ({ body, ...others }) => {
    const [unknown] = Object.keys(others)
    if (unknown !== undefined) return `spec.${unknown} means nothing here.`
    return isBody(body) ? { body } : 'spec.body is who sits together: membership, board, executive, officers, or committee: and what a committee goes by.'
  },
  review: (site, { body }) => rosterOf(site, body),
}

export const reviewRoster = (request: Request, segment: unknown): Promise<Response> => askedBy(request, segment, REVIEW)
