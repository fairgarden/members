import { and, desc, eq, gt, inArray, isNotNull, lt, sql } from 'drizzle-orm'
import { halvesOf, mapOf, slotsIn, stretchesOf, suggestedIn, type Purpose, type Said, type Slot, type Suggestion, type Times, type WeekMap } from './availability-written.ts'
import { getConfig } from './config.ts'
import { FEWEST, saysOfFew, type Counted } from './counts.ts'
import { db, type Database } from './db.ts'
import { availability, availabilityAskedAbout, availabilityQuestions, members } from './schema.ts'
import { isKnownMark, marksOf } from './sealing.ts'
import { STANDING } from './standing.ts'

/**
 * When members are usually free. Each says it on a page of their own, and is
 * the only one who ever reads it there. Whoever plans something is told how
 * many of some members are free at each time of a week, and never who: see
 * `howManyAreFree`.
 */

/** What somebody said, and when they last looked it over. */
export interface Kept extends Said {
  lookedOverAt: Date
}

const theirs = (tenant: string, sub: string) => and(eq(availability.tenant, tenant), eq(availability.sub, sub))

export const findAvailability = async (tenant: string, sub: string): Promise<Kept | undefined> => {
  const [found] = await (await db())
    .select({ usual: availability.usual, times: availability.times, purposes: availability.purposes, volunteering: availability.volunteering, lookedOverAt: availability.lookedOverAt })
    .from(availability)
    .where(theirs(tenant, sub))
  if (!found) return undefined
  const { volunteering, ...kept } = found
  return { ...kept, ...(volunteering ? { volunteering } : {}) }
}

/** Keep what a member says now in the place of what they said before. */
export const keepAvailability = async (tenant: string, sub: string, { usual, times, purposes, volunteering }: Said): Promise<void> => {
  const said = { usual, times, purposes, volunteering: volunteering ?? null }
  await (await db())
    .insert(availability)
    .values({ tenant, sub, ...said })
    .onConflictDoUpdate({ target: [availability.tenant, availability.sub], set: { ...said, lookedOverAt: sql`now()` } })
}

/** Take all of it back. */
export const forgetAvailability = async (tenant: string, sub: string): Promise<void> => {
  await (await db()).delete(availability).where(theirs(tenant, sub))
}

/** How long what somebody said is taken to hold before they are asked whether it does. */
const HOLDS = sql`interval '6 months'`

/** When a member last looked over what they said, where that is long enough ago to ask whether it is still right. Undefined where it is not, and where they never said anything: nobody is asked to. */
export const lookedOverLongAgo = async (tenant: string, sub: string): Promise<Date | undefined> => {
  const [found] = await (await db())
    .select({ at: availability.lookedOverAt })
    .from(availability)
    .where(and(theirs(tenant, sub), lt(availability.lookedOverAt, sql`now() - ${HOLDS}`)))
  return found?.at
}

/**
 * How long a map holds. Several maps of nearly the same people tell what sets
 * them apart: of a committee before somebody joined it and after, when that
 * one person is free. So until so many days are over, nothing new is told that
 * would come down to what fewer than `FEWEST` people said, once it is put
 * together with the maps there are: see `saysOfFew`. Where one of those has
 * only people in it that are asked about now, that one is told again, as they
 * were counted then; and otherwise nothing is.
 */
export const HELD_DAYS = 7

export interface Asking {
  /** What the service that asks is called to the id service. */
  service: string
  purpose: Purpose
  /** By their accounts: whoever is no member here, or on hold, is not counted. */
  accounts: readonly string[]
  minutes: number
  from: string
  to: string
}

export interface Free {
  /** How many of them are members; or were asked about, where nothing is told of them. */
  of: number
  /** How many of those are counted in what is told: none where nothing is, for then it isn't said how many could be. */
  answered: number
  slots: Slot[]
  suggested: Suggestion[]
  /** When they were counted. */
  countedAt?: Date
  /** Why nothing is told: fewer than `FEWEST` said when they are free; or it would tell when fewer than that are, beside what was told lately. */
  reason?: 'TooFew' | 'TooAlike'
}

type Read = Pick<Database, 'select'>

/** The maps that still hold on a site, the last first, each with who is in it and what they said. */
const heldOn = async (tx: Read, tenant: string) => {
  const held = await tx
    .select({ id: availabilityQuestions.id, answered: availabilityQuestions.answered, map: availabilityQuestions.map, counted: availabilityQuestions.counted, askedAt: availabilityQuestions.askedAt })
    .from(availabilityQuestions)
    .where(and(eq(availabilityQuestions.tenant, tenant), isNotNull(availabilityQuestions.map), gt(availabilityQuestions.askedAt, sql`now() - ${HELD_DAYS} * interval '1 day'`)))
    .orderBy(desc(availabilityQuestions.askedAt))
  return held.map((one) => ({ ...one, map: one.map!, counted: new Map(Object.entries(one.counted ?? {})) }))
}

/** What marks are made for here, so that one of anything else is another. */
const MARKED = 'availability'

/** How many people set two counts apart: whoever is in one of them alone, and whoever said something else for the other. */
const apart = (one: Counted, other: Counted): number => [...new Set([...one.keys(), ...other.keys()])].filter((person) => one.get(person) !== other.get(person)).length

/**
 * How many of some members are free when, for something so long between two
 * times of day. Nothing is told of fewer than `FEWEST`, nor what would give
 * that away beside the maps there are: see `HELD_DAYS`. Nor is it said then
 * how many of them are members, or have said when they are free, which would
 * tell it of one of them. Whatever comes of it, that it was asked is written
 * down, with whom it was about.
 */
export const howManyAreFree = async (tenant: string, { service, purpose, accounts, minutes, from, to }: Asking): Promise<Free> =>
  (await db()).transaction(async (tx) => {
    // One after another: two at once would each not know of the other's.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`members availability ${tenant}`}, 0))`)
    const asked = [...new Set(accounts)]
    const people =
      asked.length === 0
        ? []
        : await tx
            .select({ sub: members.sub, said: availability })
            .from(members)
            .leftJoin(availability, and(eq(availability.tenant, members.tenant), eq(availability.sub, members.sub)))
            .where(and(eq(members.tenant, tenant), inArray(members.sub, asked), inArray(members.status, [...STANDING])))
    const answers = people.flatMap(({ sub, said }) => (said?.purposes.includes(purpose) ? [{ sub, times: (purpose === 'volunteering' && said.volunteering) || (said as Times) }] : []))
    const isEnough = answers.length >= FEWEST

    const { secrets } = getConfig()
    const kept = isEnough ? await heldOn(tx, tenant) : []
    const known = new Set(kept.flatMap(({ counted }) => [...counted].flat()))
    // Another secret can be in use since a map was kept. What is known again of it is marked with that one from now on, as long as both are there.
    const renewed = new Map<string, string>()
    const markOf = (...what: string[]): string => {
      const [mark, ...others] = marksOf(secrets, MARKED, tenant, JSON.stringify(what))
      for (const other of others) if (known.has(other)) renewed.set(other, mark)
      return mark
    }
    const counted: Counted = new Map(answers.map(({ sub, times }) => [markOf(sub), markOf(sub, halvesOf(times))]))
    const theirs = new Set(people.map(({ sub }) => markOf(sub)))
    const nowMarked = (mark: string) => renewed.get(mark) ?? mark
    const maps = kept.map((one) => ({ ...one, counted: new Map([...one.counted].map(([who, said]) => [nowMarked(who), nowMarked(said)])) }))
    if (renewed.size > 0) for (const { id, counted: marks } of maps) await tx.update(availabilityQuestions).set({ counted: Object.fromEntries(marks) }).where(and(eq(availabilityQuestions.tenant, tenant), eq(availabilityQuestions.id, id)))

    // While there is a map of which nobody can tell any more who is in it, nothing new is held against it, and so nothing new is told.
    const areRead = maps.every((one) => one.counted.size > 0) && [...known].every((mark) => isKnownMark(secrets, mark))
    const same = maps.find((one) => apart(one.counted, counted) === 0)
    const isNew = isEnough && !same && areRead && !saysOfFew([...maps.map((one) => one.counted), counted])
    // Of several with nobody else in them, the nearest; and of those the last.
    const held = isEnough && !isNew ? (same ?? maps.filter((one) => one.counted.size > 0 && [...one.counted.keys()].every((person) => theirs.has(person))).sort((one, other) => apart(one.counted, counted) - apart(other.counted, counted))[0]) : undefined
    const fresh: WeekMap | undefined = isNew ? mapOf(answers.map(({ times }) => stretchesOf(times))) : undefined
    const [of, answered] = [people.length, held?.answered ?? answers.length]

    const [question] = await tx
      .insert(availabilityQuestions)
      .values({ tenant, service, purpose, minutes, of, answered, map: fresh ?? null, counted: fresh ? Object.fromEntries(counted) : null, toldAs: held?.id ?? null })
      .returning({ id: availabilityQuestions.id, askedAt: availabilityQuestions.askedAt })
    if (people.length > 0) await tx.insert(availabilityAskedAbout).values(people.map(({ sub }) => ({ tenant, question: question.id, sub })))

    const map = held?.map ?? fresh
    if (!map) return { of: asked.length, answered: 0, slots: [], suggested: [], reason: isEnough ? 'TooAlike' : 'TooFew' }
    const slots = slotsIn(map, { minutes, from, to })
    return { of, answered, slots, suggested: suggestedIn(slots, minutes), countedAt: held?.askedAt ?? question.askedAt }
  })

/** Forget what was asked more than so many days ago, though none that still holds; and the counts that do not. */
export const forgetOldQuestions = async (database: Pick<Database, 'delete' | 'update'>, days: number): Promise<void> => {
  await database.delete(availabilityQuestions).where(lt(availabilityQuestions.askedAt, sql`now() - ${Math.max(days, HELD_DAYS)} * interval '1 day'`))
  await database
    .update(availabilityQuestions)
    .set({ map: null, counted: null })
    .where(and(isNotNull(availabilityQuestions.map), lt(availabilityQuestions.askedAt, sql`now() - ${HELD_DAYS} * interval '1 day'`)))
}
