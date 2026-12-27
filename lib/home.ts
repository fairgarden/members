import { and, between, count, countDistinct, desc, eq, gte, inArray, isNull, lt, lte, ne, notInArray, or, sql, type SQL } from 'drizzle-orm'
import { alias } from 'drizzle-orm/pg-core'
import type { Brand } from './brand.ts'
import { db, type Database } from './db.ts'
import { dayNow, isDay, monthOf, NO_MINUTES, type Minutes } from './hours-written.ts'
import { calledBy } from './listing.ts'
import type { Member } from './members.ts'
import { hours, members } from './schema.ts'
import { STANDING } from './standing.ts'

/**
 * What a member's first page says of volunteer hours: their own by month,
 * everybody's as a sum with nobody named, and what was done lately. What comes
 * out of here is handed to the page, and so to a browser: what somebody did not
 * choose to show is not in it, nor is their name.
 */

/** A month in which fewer than this logged any has no sum: of a few, somebody who knows them could work out whose hours those are. */
export const ENOUGH = 5

/** Of what somebody wrote, what there is room for on a first page, and in a table there. */
const LONGEST = 160
const LONGEST_IN_TABLE = 80

const onOneLine = (what: string): string => what.replace(/\s+/g, ' ').trim()
/** No longer than there is room for. */
const short = (what: string, longest = LONGEST): string => {
  const letters = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(what)].map(({ segment }) => segment)
  return letters.length > longest ? `${letters.slice(0, longest - 1).join('').trimEnd()}…` : what
}

const minutes = sql<number>`sum(${hours.minutes})::int`
const counted = (tenant: string) => and(eq(hours.tenant, tenant), isNull(hours.struckAt))

/** What somebody logged in a year that counts, by month: January first, each by kind. */
export const monthsOf = async (tenant: string, sub: string, year: number): Promise<Minutes[]> => {
  const month = sql<number>`extract(month from ${hours.day})::int`
  const found = await (await db()).select({ month, kind: hours.kind, minutes }).from(hours).where(and(counted(tenant), eq(hours.sub, sub), between(hours.day, `${year}-01-01`, `${year}-12-31`))).groupBy(month, hours.kind)
  return Array.from({ length: 12 }, (_, at) => found.reduce((sum, one) => (one.month === at + 1 ? { ...sum, [one.kind]: one.minutes } : sum), NO_MINUTES))
}

/** The last things that somebody logged and that count, whichever year that was in. */
export const latestOf = async (tenant: string, sub: string): Promise<{ day: string; what: string; minutes: number }[]> => {
  const found = await (await db()).select({ day: hours.day, what: hours.what, minutes: hours.minutes }).from(hours).where(and(counted(tenant), eq(hours.sub, sub))).orderBy(desc(hours.day), desc(hours.createdAt), hours.id).limit(LATEST)
  return found.map((one) => ({ ...one, what: short(onOneLine(one.what), LONGEST_IN_TABLE) }))
}

/** What everybody's is rounded to, in minutes: to the minute, two looks at it on one day would tell how long somebody took. */
export const ROUNDED = 5 * 60
/** How many months there are of everybody's. */
const MONTHS = 12

/** So many months, up to one that is not among them: before `2026-02` there are `2025-12` and `2026-01`. */
export const monthsBefore = (month: string, many: number): string[] => {
  const end = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1
  return Array.from({ length: many }, (_, at) => end - many + at).map((one) => `${Math.floor(one / 12)}-${String((one % 12) + 1).padStart(2, '0')}`)
}

/** A month, `2026-04`, and about how long everybody took in it. */
export interface Together {
  month: string
  minutes: number | null
}

/**
 * What everybody logged in the last twelve months that are over, rounded. Null
 * for one in which too few of them did, whether that is four or nobody, or
 * which comes out as nothing.
 */
export const everybodysMonths = async (tenant: string, now = monthOf(dayNow())): Promise<Together[]> => {
  const months = monthsBefore(now, MONTHS)
  const month = sql<string>`to_char(${hours.day}, 'YYYY-MM')`
  const found = await (await db()).select({ month, minutes }).from(hours).where(and(counted(tenant), gte(hours.day, `${months[0]}-01`), lt(hours.day, `${now}-01`))).groupBy(month).having(gte(countDistinct(hours.sub), ENOUGH))
  return months.map((one) => ({ month: one, minutes: Math.round((found.find((other) => other.month === one)?.minutes ?? 0) / ROUNDED) * ROUNDED || null }))
}

/** How many members there are, none of them on hold, and how many of those became one in a year. */
export const countMembers = async (tenant: string, year: number): Promise<{ all: number; came: number }> => {
  const [found] = await (await db())
    .select({ all: count(), came: sql<number>`count(*) filter (where extract(year from ${members.joinedAt} at time zone 'UTC') = ${year})::int` })
    .from(members)
    .where(and(eq(members.tenant, tenant), inArray(members.status, [...STANDING])))
  return found
}

/** How far back there is anything of what was done: who shows theirs was told so, where they chose it. */
const KEPT_DAYS = 90
/** How much of it a first page has, and about how much a page of its own. */
export const LATELY = 10
const A_PAGE = 40
/** The last of their own there, whenever that was. */
const LATEST = 5

/** Some members: those there is room to name, and how many more there are, or gave no name. */
export interface People {
  names: string[]
  others: number
}

/** Something that was done. */
export interface Done {
  /** Who did it, each of whom shows what they volunteer for: null for whoever is looking, whose own it is. */
  who: People | null
  what: string
  day: string
  /** Only of one's own. */
  minutes: number | null
  /** One's own that whoever may let people in logged for them. */
  isLoggedFor: boolean
  /** Of one's own, whom they worked with: whoever asked them, and those who said yes to the same, by name where they show it. */
  with: People | null
}

/** Three have room for their names. Of more, two, and how many the rest are. */
const peopleOf = (all: readonly Pick<Member, 'nickname' | 'name'>[]): People => {
  const named = all.flatMap((one) => calledBy(one) ?? [])
  const names = named.slice(0, all.length > 3 ? 2 : 3)
  return { names, others: all.length - names.length }
}

/** All that came of one entry goes by it: itself, and what each who was asked has from saying yes. */
const entry = sql<string>`coalesce(${hours.askedAbout}, ${hours.id})`
const asker = alias(members, 'asker')
const shows = (who: typeof members | typeof asker) => and(eq(who.showsWork, true), inArray(who.status, [...STANDING]))

/**
 * What others did, by what came of one entry in the same words, the last day
 * first. What somebody did has words in it, and is here only where whoever
 * wrote them shows theirs: whose it is, and where they said yes to it, whoever
 * asked them. What was logged for somebody by whoever may let people in is in
 * that one's words, and here for nobody.
 */
const othersDid = (database: Database, tenant: string, sub: string, which: SQL | undefined) =>
  database
    .select({
      entry,
      what: hours.what,
      day: sql<string>`max(${hours.day})::text`,
      at: sql<Date>`max(${hours.createdAt})`.mapWith(hours.createdAt),
      // Whoever wrote it first, and then each as they said yes.
      who: sql<Pick<Member, 'nickname' | 'name'>[]>`json_agg(json_build_object('nickname', ${members.nickname}, 'name', ${members.name}) order by ${hours.askedBy} is not null, ${hours.createdAt}, ${hours.id})`,
    })
    .from(hours)
    .innerJoin(members, and(eq(members.tenant, hours.tenant), eq(members.sub, hours.sub)))
    .leftJoin(asker, and(eq(asker.tenant, hours.tenant), eq(asker.sub, hours.askedBy)))
    .where(and(eq(hours.tenant, tenant), ne(hours.sub, sub), isNull(hours.struckAt), isNull(hours.loggedBy), shows(members), or(isNull(hours.askedBy), eq(hours.askedBy, sub), shows(asker)), which))
    .groupBy(entry, hours.what)
    .orderBy(({ day, at }) => [desc(day), desc(at), entry])

/** Who is looking, and whether they may see the members. */
interface Looking {
  sub: string
  seesList: boolean
}

/** What was done from one day to another, the last first: one's own, and so much of what the others did. */
const doneIn = async (database: Database, tenant: string, { sub, seesList }: Looking, { from, until }: { from: string; until?: string }, most?: number) => {
  const then = and(gte(hours.day, from), until === undefined ? undefined : lte(hours.day, until))
  const own = await database
    .select({ entry, what: hours.what, day: hours.day, at: hours.createdAt, minutes: hours.minutes, loggedBy: hours.loggedBy, askedBy: hours.askedBy })
    .from(hours)
    .where(and(counted(tenant), eq(hours.sub, sub), then))
    .orderBy(desc(hours.day), desc(hours.createdAt), hours.id)
  const others = othersDid(database, tenant, sub, and(then, notInArray(entry, own.map((one) => one.entry))))
  const theirs = seesList ? await (most === undefined ? others : others.limit(most)) : []
  return [...own.map((one) => ({ ...one, who: null })), ...theirs.map((one) => ({ ...one, minutes: null, loggedBy: null, askedBy: null }))].sort((one, other) =>
    one.day === other.day ? other.at.getTime() - one.at.getTime() : one.day < other.day ? 1 : -1
  )
}

/** As a page has it, with whom one's own was done together. */
const told = async (database: Database, tenant: string, { sub, seesList }: Looking, all: Awaited<ReturnType<typeof doneIn>>, wordsOf: (what: string) => string): Promise<Done[]> => {
  const shared = all.flatMap((one) => (one.who === null ? [one.entry] : []))
  const beside = seesList && shared.length > 0 ? await othersDid(database, tenant, sub, inArray(entry, shared)) : []
  return all.map(({ entry: of, who, what, day, minutes, loggedBy, askedBy }) => {
    const others = who === null ? beside.filter((one) => one.entry === of).flatMap((one) => one.who) : []
    return {
      who: who && peopleOf(who),
      what: wordsOf(onOneLine(what)),
      day,
      minutes,
      isLoggedFor: loggedBy !== null,
      // Whoever asked them was there, whether that one shows it or not.
      with: others.length > 0 ? peopleOf(others) : askedBy === null ? null : { names: [], others: 1 },
    }
  })
}

const DAY_MS = 24 * 60 * 60 * 1000
const firstKept = () => dayNow(Date.now() - KEPT_DAYS * DAY_MS)

/**
 * The last things that were done, by the day they were: one's own, and those
 * of members who show the others what they volunteer for, for whoever may see
 * the members. Of theirs there are their words and the day: never how long,
 * nor that anything was struck, which is for them. What several did together
 * is one line, and one's own where one was there. However much the others did,
 * the last of one's own is among them.
 */
export const latelyFor = async (tenant: string, looking: Looking): Promise<Done[]> => {
  const database = await db()
  const all = await doneIn(database, tenant, looking, { from: firstKept() }, LATELY)
  const [last, own] = [all.slice(0, LATELY), all.find(({ who }) => who === null)]
  if (own && !last.includes(own)) last[LATELY - 1] = own
  return told(database, tenant, looking, last, (what) => short(what))
}

/** All of it, by whole days, from one on or from the last: a page of them, and the day the next begins at, where there is more. */
export const doneUpTo = async (tenant: string, looking: Looking, until?: string): Promise<{ done: Done[]; older: string | null }> => {
  const database = await db()
  const from = firstKept()
  const all = await doneIn(database, tenant, looking, { from, until }, A_PAGE + 1)
  if (all.length <= A_PAGE) return { done: await told(database, tenant, looking, all, String), older: null }
  // The day the page is full on is on it whole.
  const { day } = all[A_PAGE - 1]
  const [page, [next]] = await Promise.all([doneIn(database, tenant, looking, { from: day, until }), doneIn(database, tenant, looking, { from, until: dayNow(Date.parse(day) - DAY_MS) }, 1)])
  return { done: await told(database, tenant, looking, page, String), older: next?.day ?? null }
}

/** A day that there can be anything of, out of an address. */
export const dayKept = (segment: string): string | undefined => (isDay(segment) && segment >= firstKept() && segment <= dayNow() ? segment : undefined)

/** Another of the site's services that something comes from: its line leads there, with its mark. */
export interface From {
  /** What it is called, in the page's language. */
  name: string
  url: string
  logo: Brand['logo']
}

/** What happened on a day: something that was done, or something that has another service to go to. */
export type Happening = { day: string } & ({ is: 'done'; done: Done } | { is: 'rules-changed'; from: From | null })

/** What was done with what else happened, the last day first, and no more of it than there is room for: one's own last is never what gives way. */
export const happened = (done: readonly Done[], others: readonly Happening[], most = Infinity): Happening[] => {
  const all = [...others, ...done.map((one): Happening => ({ is: 'done', day: one.day, done: one }))].sort((one, other) => (one.day === other.day ? 0 : one.day < other.day ? 1 : -1))
  const isOwn = (one: Happening) => one.is === 'done' && one.done.who === null
  while (all.length > most) all.splice(all.filter(isOwn).length === 1 ? all.findLastIndex((one) => !isOwn(one)) : all.length - 1, 1)
  return all
}
