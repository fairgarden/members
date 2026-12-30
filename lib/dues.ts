import { and, count, desc, eq, inArray, lt, ne, sql } from 'drizzle-orm'
import { db, type Transaction } from './db.ts'
import { isSameWay, keptAs, paidOf, partsOf, standOf, wayFor, type KeptWay, type Paid, type Stand, type Way } from './dues-ways.ts'
import type { DuesState, WrittenDues } from './dues-written.ts'
import { writeTo } from './emails.ts'
import { dayNow, yearNow } from './hours-written.ts'
import type { Somebody } from './hours.ts'
import { calledBy } from './listing.ts'
import type { DuesSaid } from './policy.ts'
import { dues, duesAsked, duesWays, members } from './schema.ts'
import { inStanding } from './standing.ts'

/**
 * What is recorded of members' dues. No money moves here: whoever keeps the
 * record says that it did. Nobody's are read here but by their own `sub`, or
 * for whoever keeps the record, which the page or the action asks first. No
 * word of it goes to another service, nor into the record of decisions.
 */

/** One thing that was recorded of a year's dues: of what it is for, the last one counts. */
export interface DuesRecord extends WrittenDues {
  nth: number
  /** The way they were on then, as the documents had it. */
  way: KeptWay | null
  by: Somebody
  /** Whoever keeps the record did, of their own dues. */
  isOwn: boolean
  at: Date
}

/** The names of whoever recorded something: nobody's who is no member any more. */
export const namesOf = async (tenant: string, subs: readonly string[]): Promise<(sub: string) => Somebody> => {
  const some = [...new Set(subs)]
  const known = some.length === 0 ? [] : await (await db()).select({ sub: members.sub, nickname: members.nickname, name: members.name }).from(members).where(and(eq(members.tenant, tenant), inArray(members.sub, some)))
  const names = new Map(known.map((member) => [member.sub, calledBy(member)]))
  return (sub) => ({ name: names.get(sub) ?? null })
}

const ofYear = (tenant: string, sub: string, year: number) => and(eq(dues.tenant, tenant), eq(dues.sub, sub), eq(dues.year, year))

/** All that was recorded of somebody's dues in a year, the last first. */
export const duesOf = async (tenant: string, sub: string, year: number): Promise<DuesRecord[]> => {
  const found = await (await db()).select().from(dues).where(ofYear(tenant, sub, year)).orderBy(desc(dues.nth))
  const named = await namesOf(tenant, found.map(({ recordedBy }) => recordedBy))
  return found.map(({ nth, months, state, amount, thousandths, currency, day, how, way, recordedBy, recordedAt }) => ({ nth, months, state, amount, thousandths, currency, day, how, way, by: named(recordedBy), isOwn: recordedBy === sub, at: recordedAt }))
}

/** Which way somebody pays a year's dues by, who picked it, and when: nothing where nobody did. */
export interface PickedWay {
  /** As the documents had it as it was picked. */
  way: KeptWay
  by: Somebody
  isOwn: boolean
  at: Date
}

export const pickedWay = async (tenant: string, sub: string, year: number): Promise<PickedWay | undefined> => {
  const [picked] = await (await db()).select().from(duesWays).where(and(eq(duesWays.tenant, tenant), eq(duesWays.sub, sub), eq(duesWays.year, year)))
  if (!picked) return undefined
  return { way: picked.kept, by: (await namesOf(tenant, [picked.pickedBy]))(picked.pickedBy), isOwn: picked.pickedBy === sub, at: picked.pickedAt }
}

/**
 * Pay by another way: the member's own to say until something is recorded of
 * the year, and whoever keeps the record's at any time. `drawn` is the one that
 * was picked as the form was drawn. Nothing that was recorded is touched.
 */
export const pickWay = async (tenant: string, by: string, sub: string, year: number, way: KeptWay, drawn: string, keeps: boolean): Promise<'done' | 'changed' | 'recorded' | 'gone'> =>
  (await db()).transaction(async (tx) => {
    const [member] = await tx.select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, sub))).for('no key update')
    if (!member) return 'gone'
    const [picked] = await tx.select({ way: duesWays.way, kept: duesWays.kept }).from(duesWays).where(and(eq(duesWays.tenant, tenant), eq(duesWays.sub, sub), eq(duesWays.year, year)))
    // What was asked as they picked it still is.
    if (picked && isSameWay(picked.kept, way)) return 'done'
    if (!keeps && (await lastFor(tx, tenant, sub, year)).nth > 0) return 'recorded'
    if ((picked?.way ?? '') !== drawn) return 'changed'
    await tx.insert(duesWays).values({ tenant, sub, year, way: way.id, kept: way, pickedBy: by }).onConflictDoUpdate({ target: [duesWays.tenant, duesWays.sub, duesWays.year], set: { way: way.id, kept: way, pickedBy: by, pickedAt: sql`now()` } })
    return 'done'
  })

/** One of the documents' ways as it is taken for a year: with what it asks, unless that year is over. They may have asked something else then. */
export const takenFor = (way: Way, said: DuesSaid, year: number): KeptWay => (year === yearNow() ? keptAs(way, said) : keptAs({ ...way, amount: null }, { yearly: null, currency: said.currency }))

/** The ways there are to pay a year by the documents as they are now, with what each asks. Which there were in a year that is over isn't known: that goes by what was kept. */
export const waysNow = (said: DuesSaid, year: number): KeptWay[] => (year === yearNow() ? said.ways.map((way) => takenFor(way, said, year)) : [])

/** How somebody stands, by what was recorded, what they picked, and what the documents say. */
const standing = (records: readonly (WrittenDues & { nth: number; way: KeptWay | null })[], picked: KeptWay | null, said: DuesSaid, year: number, joinedAt: Date, isNotDueYet: boolean) => {
  const ways = waysNow(said, year)
  const way = wayFor(ways, picked, records)
  return { way, stand: standOf(records, { ways, way, year, today: dayNow(), joinedAt, isNotDueYet }) }
}

/** The same for one member, with what it goes by. `said` is what the documents say to them, by the day they joined. */
export const duesStandOf = async (tenant: string, { sub, joinedAt }: { sub: string; joinedAt: Date }, said: DuesSaid, year = yearNow()) => {
  const [records, picked] = await Promise.all([duesOf(tenant, sub, year), pickedWay(tenant, sub, year)])
  return { records, picked, ...standing(records, picked?.way ?? null, said, year, joinedAt, said.isNotDueYet === true) }
}

/**
 * What whoever keeps the record writes a year down by: the ways there are to
 * pick from, the one they are on, and its months. Last year's are written down
 * in January too: as long as nothing is recorded of it, it is by the ways there
 * are now, as it was the evening before, or by the one that was picked then.
 */
export const toRecordBy = (said: DuesSaid, year: number, joinedAt: Date, { records, way, stand }: Awaited<ReturnType<typeof duesStandOf>>): { ways: KeptWay[]; way: KeptWay | undefined; parts: Stand['parts'] } => {
  if (year !== yearNow() - 1 || records.length > 0) return { ways: waysNow(said, year), way, parts: stand.parts }
  const ways = said.ways.map((one) => takenFor(one, said, year))
  if (way) return { ways, way, parts: stand.parts }
  const only = wayFor(ways, null)
  return { ways, way: only, parts: partsOf(only, year, joinedAt).map((month) => ({ month, state: 'none', amount: null })) }
}

/** The years something was recorded of, or asked for, the last one first: somebody's, or everybody's. */
export const duesYears = async (tenant: string, sub?: string): Promise<number[]> => {
  const database = await db()
  const [recorded, asked, picked] = await Promise.all([
    database.selectDistinct({ year: dues.year }).from(dues).where(and(eq(dues.tenant, tenant), sub === undefined ? undefined : eq(dues.sub, sub))),
    database.selectDistinct({ year: duesAsked.year }).from(duesAsked).where(and(eq(duesAsked.tenant, tenant), sub === undefined ? undefined : eq(duesAsked.sub, sub))),
    database.selectDistinct({ year: duesWays.year }).from(duesWays).where(and(eq(duesWays.tenant, tenant), sub === undefined ? undefined : eq(duesWays.sub, sub))),
  ])
  return [...new Set([...recorded, ...asked, ...picked].map(({ year }) => year))].sort((one, other) => other - one)
}

const SAID = ['state', 'amount', 'day', 'how'] as const satisfies (keyof WrittenDues)[]
const isSame = (one: WrittenDues, other: WrittenDues): boolean => SAID.every((what) => one[what] === other[what]) && JSON.stringify(one.months) === JSON.stringify(other.months)
const NOTHING: WrittenDues = { months: null, state: 'none', amount: null, thousandths: null, currency: null, day: null, how: null }

/** What settles whether anything is still to be talked about: some of it, one part, or nothing, does not. Something else that was agreed does, whatever it is for. */
const settles = ({ state, months }: WrittenDues): boolean => state === 'arranged' || state === 'waived' || (state === 'paid' && months === null)

const lastFor = async (tx: Transaction, tenant: string, sub: string, year: number): Promise<{ nth: number; last: WrittenDues }> => {
  const [last] = await tx.select().from(dues).where(ofYear(tenant, sub, year)).orderBy(desc(dues.nth)).limit(1)
  return { nth: last?.nth ?? 0, last: last ?? NOTHING }
}

/** What they asked for is answered by what is recorded now, and they are sent an email that it is: but for whoever records their own. */
const answerIn = async (tx: Transaction, tenant: string, by: string, sub: string, year: number): Promise<void> => {
  const answered = await tx.delete(duesAsked).where(and(eq(duesAsked.tenant, tenant), eq(duesAsked.sub, sub), eq(duesAsked.year, year))).returning({ year: duesAsked.year })
  if (answered.length > 0 && by !== sub) await writeTo(tx, tenant, [{ sub, about: { what: 'dues', year } }])
}

/**
 * Record how a member's dues stand, over what was recorded before: that stays,
 * under it. `drawn` is the last there was as the form was drawn: with another
 * since, nothing is recorded, and that one is said. Sent twice it is there
 * once. What they asked for, if they did, is gone once this settles it. `way`
 * is the one they pay by, which the year is judged by from then on.
 */
export const recordDues = async (tenant: string, by: string, sub: string, year: number, written: WrittenDues, drawn: number, way: KeptWay | null = null): Promise<{ nth: number; is: 'done' | 'changed' } | 'gone'> =>
  (await db()).transaction(async (tx) => {
    // One at a time of the same member's.
    const [member] = await tx.select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, sub))).for('no key update')
    if (!member) return 'gone'
    const { nth, last } = await lastFor(tx, tenant, sub, year)
    const isThere = isSame(last, written)
    if (!isThere && nth !== drawn) return { nth, is: 'changed' }
    if (!isThere) await tx.insert(dues).values({ tenant, sub, year, nth: nth + 1, ...written, way, recordedBy: by })
    if (settles(written)) await answerIn(tx, tenant, by, sub, year)
    return { nth: isThere ? nth : nth + 1, is: 'done' }
  })

/** What somebody asks for instead, and when they did. */
export interface DuesAsk {
  words: string
  at: Date
}

/** What a member wrote to whoever keeps the record: for the two of them, and nobody else. */
export const askOf = async (tenant: string, sub: string, year: number): Promise<DuesAsk | undefined> => {
  const [asked] = await (await db()).select({ words: duesAsked.words, at: duesAsked.askedAt }).from(duesAsked).where(and(eq(duesAsked.tenant, tenant), eq(duesAsked.sub, sub), eq(duesAsked.year, year)))
  return asked
}

/** Ask for another arrangement, or say it another way. */
export const askForArrangement = async (tenant: string, sub: string, year: number, words: string): Promise<void> => {
  await (await db()).insert(duesAsked).values({ tenant, sub, year, words }).onConflictDoUpdate({ target: [duesAsked.tenant, duesAsked.sub, duesAsked.year], set: { words, askedAt: sql`now()` }, setWhere: sql`${duesAsked.words} <> excluded.words` })
}

/** The last part that is paid settles the year, and so what they asked for. */
export const answerAsk = async (tenant: string, by: string, sub: string, year: number): Promise<void> => (await db()).transaction((tx) => answerIn(tx, tenant, by, sub, year))

export const takeAskBack = async (tenant: string, sub: string, year: number): Promise<void> => {
  await (await db()).delete(duesAsked).where(and(eq(duesAsked.tenant, tenant), eq(duesAsked.sub, sub), eq(duesAsked.year, year)))
}

/** How many wrote for another arrangement and have no answer yet, whichever year it is for: for whoever keeps the record, but for what they wrote themselves. */
export const countDuesAsks = async (tenant: string, but: string): Promise<number> => {
  const [row] = await (await db()).select({ asking: count() }).from(duesAsked).innerJoin(members, and(eq(members.tenant, duesAsked.tenant), eq(members.sub, duesAsked.sub))).where(and(eq(duesAsked.tenant, tenant), ne(duesAsked.sub, but)))
  return row.asking
}

/** Who asked for something else for a year before this one, and has no answer yet: those of everybody, the last year first. */
export const askingBefore = async (tenant: string, year: number): Promise<{ id: string; name: string | null; year: number }[]> => {
  const found = await (await db())
    .select({ id: members.id, sub: members.sub, nickname: members.nickname, name: members.name, year: duesAsked.year })
    .from(duesAsked)
    .innerJoin(members, and(eq(members.tenant, duesAsked.tenant), eq(members.sub, duesAsked.sub)))
    .where(and(eq(duesAsked.tenant, tenant), lt(duesAsked.year, year)))
    .orderBy(desc(duesAsked.year), duesAsked.askedAt)
  return found.map((one) => ({ id: one.id, name: calledBy(one), year: one.year }))
}

/** A member's dues in a year beside everybody's, for whoever keeps the record: their name, and nothing else of their membership. */
export interface Owed {
  /** What their record goes by. */
  id: string
  sub: string
  name: string | null
  stand: Stand
  /** What was paid, or agreed, by all that counts. */
  paid: (Paid & { state: DuesState })[]
  /** They ask for another arrangement. */
  isAsking: boolean
}

/** Everybody's dues in a year, by name. `isNotDueYet` says of whoever joined on a day whether the documents still give them time. Somebody whose membership is on hold is there only with something recorded or asked: which that is, is not said here. `isForAll` is false where they are to be written to, which somebody on hold is not. */
export const everybodysDues = async (tenant: string, said: DuesSaid, isNotDueYet: (joinedAt: Date) => Promise<boolean>, locale: string, year: number, isForAll = true): Promise<Owed[]> => {
  const database = await db()
  const [people, all, picked, asking] = await Promise.all([
    database.select({ id: members.id, sub: members.sub, nickname: members.nickname, name: members.name, status: members.status, joinedAt: members.joinedAt }).from(members).where(eq(members.tenant, tenant)),
    database.select().from(dues).where(and(eq(dues.tenant, tenant), eq(dues.year, year))).orderBy(dues.nth),
    database.select({ sub: duesWays.sub, way: duesWays.kept }).from(duesWays).where(and(eq(duesWays.tenant, tenant), eq(duesWays.year, year))),
    database.select({ sub: duesAsked.sub }).from(duesAsked).where(and(eq(duesAsked.tenant, tenant), eq(duesAsked.year, year))),
  ])
  const [records, ways, asks] = [Map.groupBy(all, ({ sub }) => sub), new Map(picked.map(({ sub, way }) => [sub, way])), new Set(asking.map(({ sub }) => sub))]
  const { compare } = new Intl.Collator(locale, { numeric: true })
  // The newest first: from somebody whose dues are due on, everybody's are.
  const waits = new Map<string, boolean>()
  for (const { sub, joinedAt } of people.toSorted((one, other) => other.joinedAt.getTime() - one.joinedAt.getTime())) waits.set(sub, await isNotDueYet(joinedAt))
  return people
    .map((member) => {
      const theirs = records.get(member.sub) ?? []
      const { stand } = standing(theirs, ways.get(member.sub) ?? null, said, year, member.joinedAt, waits.get(member.sub) === true)
      return { member, owed: { id: member.id, sub: member.sub, name: calledBy(member), stand, paid: paidOf(theirs), isAsking: asks.has(member.sub) } }
    })
    .filter(({ member, owed }) => inStanding(member) || (isForAll && (owed.stand.state !== 'none' || owed.isAsking)))
    .map(({ owed }) => owed)
    .sort((one, other) => Number(one.name === null) - Number(other.name === null) || compare(one.name ?? '', other.name ?? '') || (one.id < other.id ? -1 : 1))
}

/** What a year's dues come to, with nobody named: nor how many have another arrangement, or are behind, which in a small organization is somebody everybody can name. */
export const sumOfDues = (people: readonly Owed[]) => ({
  paid: people.filter(({ stand }) => stand.state === 'paid').length,
  soFar: people.filter(({ stand }) => stand.state === 'so-far').length,
  amounts: people.flatMap(({ paid }) => paid).flatMap(({ state, thousandths, currency }) => ((state === 'paid' || state === 'part') && thousandths !== null ? [{ thousandths, currency }] : [])),
  /** Some was paid in something that is no number, or nobody said how much: that is in no sum. */
  isMore: people.flatMap(({ paid }) => paid).some(({ state, thousandths }) => (state === 'paid' || state === 'part') && thousandths === null),
})
