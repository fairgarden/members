import { createHash } from 'node:crypto'
import { and, asc, between, count, desc, eq, gt, inArray, isNotNull, isNull, ne, notInArray, or, sql, type SQL } from 'drizzle-orm'
import { db, type Transaction } from './db.ts'
import { ASKED_DAYS, NO_MINUTES, whenWrong, type Minutes, type Written, type Wrongs } from './hours-written.ts'
import { calledBy, type Looking } from './listing.ts'
import type { Member } from './members.ts'
import { hours, hoursAsked, hoursDeleted, members } from './schema.ts'
import { inStanding, STANDING } from './standing.ts'

/**
 * Members' volunteer hours. An entry counts once it is logged. Whose it is
 * comes from the session of whoever sends it, and nobody's are read here but
 * by their own `sub`, or for whoever may let people in, which the page or the
 * action asks first.
 */

/** Another member, by the name they go by: null for somebody who gave none, or is no member any more. */
export interface Somebody {
  name: string | null
}

/** An entry with what its page says of it. */
export interface Entry extends Written {
  id: string
  /** Null where they logged it themselves. */
  loggedBy: Somebody | null
  askedBy: Somebody | null
  changedAt: Date | null
  /** Set where it does not count. */
  struckAt: Date | null
  struckBy: Somebody | null
  struckBecause: string | null
  /** The times before that it was struck and put back. */
  undone: { struckAt: Date; struckBy: Somebody; because: string; at: Date; by: Somebody }[]
}

const hash = (...parts: (string | number | null)[]): string => createHash('sha256').update(JSON.stringify(parts)).digest('hex')

/** The same ID each time for the same. */
const idFrom = (...parts: string[]): string => hash(...parts).replace(/^(.{8})(.{4}).(.{3}).(.{3})(.{12}).*$/, '$1-$2-8$3-8$4-$5')

/** What the entry goes by that somebody has from saying yes to another's. */
export const addedFrom = (tenant: string, sub: string, id: string): string => idFrom('asked', tenant, sub, id)

const said = ({ day, startedAt, minutes, kind, what }: Written) => [day, startedAt?.slice(0, 5) ?? null, minutes, kind, what] as const

/** How an entry stands, to tell whether it was changed since somebody had it before them. */
export const digestOf = (entry: Written): string => hash(...said(entry)).slice(0, 22)

const entriesWhere = async (tenant: string, where: SQL | undefined): Promise<(Entry & { sub: string })[]> => {
  const database = await db()
  const found = await database
    .select()
    .from(hours)
    .where(and(eq(hours.tenant, tenant), where))
    .orderBy(desc(hours.day), sql`${hours.startedAt} desc nulls last`, desc(hours.createdAt), hours.id)
  const others = [...new Set(found.flatMap(({ loggedBy, askedBy, struckBy, undone }) => [loggedBy, askedBy, struckBy, ...undone.flatMap((one) => [one.struckBy, one.by])]))].filter((sub) => sub !== null)
  const known = others.length === 0 ? [] : await database.select({ sub: members.sub, nickname: members.nickname, name: members.name }).from(members).where(and(eq(members.tenant, tenant), inArray(members.sub, others)))
  const names = new Map(known.map((member) => [member.sub, calledBy(member)]))
  const somebody = (sub: string): Somebody => ({ name: names.get(sub) ?? null })
  return found.map(({ id, sub, day, startedAt, minutes, kind, what, loggedBy, askedBy, changedAt, struckAt, struckBy, struckBecause, undone }) => ({
    id,
    sub,
    day,
    startedAt: startedAt?.slice(0, 5) ?? null,
    minutes,
    kind,
    what,
    loggedBy: loggedBy === null ? null : somebody(loggedBy),
    askedBy: askedBy === null ? null : somebody(askedBy),
    changedAt,
    struckAt,
    struckBy: struckBy === null ? null : somebody(struckBy),
    struckBecause,
    undone: undone.map((one) => ({ struckAt: new Date(one.struckAt), struckBy: somebody(one.struckBy), because: one.because, at: new Date(one.at), by: somebody(one.by) })),
  }))
}

const ofYear = (year: number) => between(hours.day, `${year}-01-01`, `${year}-12-31`)

/** What somebody logged in a year, newest first. */
export const hoursIn = async (tenant: string, sub: string, year: number): Promise<Entry[]> => entriesWhere(tenant, and(eq(hours.sub, sub), ofYear(year)))

/** What that comes to, for a page that says no more of it. */
export const minutesOfYear = async (tenant: string, sub: string, year: number): Promise<number> => {
  const [row] = await (await db())
    .select({ minutes: sql<number>`coalesce(sum(${hours.minutes}), 0)::int` })
    .from(hours)
    .where(and(eq(hours.tenant, tenant), eq(hours.sub, sub), ofYear(year), isNull(hours.struckAt)))
  return row.minutes
}

const UUID = /^[\da-f]{8}(?:-[\da-f]{4}){3}-[\da-f]{12}$/i

/** One entry, with whose it is: who may see it is for whoever asks to tell. */
export const findHours = async (tenant: string, id: string): Promise<(Entry & { sub: string }) | undefined> => (UUID.test(id) ? (await entriesWhere(tenant, eq(hours.id, id)))[0] : undefined)

/** The years anything was logged in, the last one first: somebody's, or everybody's. */
export const yearsOf = async (tenant: string, sub?: string): Promise<number[]> => {
  const year = sql<number>`extract(year from ${hours.day})::int`
  const found = await (await db())
    .selectDistinct({ year })
    .from(hours)
    .where(and(eq(hours.tenant, tenant), sub === undefined ? undefined : eq(hours.sub, sub)))
    .orderBy(desc(year))
  return found.map((one) => one.year)
}

/** What was struck lately of somebody's hours, or put back, whichever year it is of. */
export const struckLately = async (tenant: string, sub: string): Promise<Entry[]> => {
  const since = new Date(Date.now() - ASKED_DAYS * 24 * 60 * 60 * 1000)
  const all = await entriesWhere(tenant, and(eq(hours.sub, sub), or(isNotNull(hours.struckAt), sql`jsonb_array_length(${hours.undone}) > 0`)))
  return all.filter(({ struckAt, undone }) => (struckAt ?? undone.at(-1)!.at) > since)
}

/** Whom of those they name somebody may say was there: members they see in the list, and not themselves. */
const namedBy = async (tx: Transaction, tenant: string, sub: string, ids: readonly string[]): Promise<{ sub: string }[]> => {
  const known = ids.filter((id) => UUID.test(id))
  if (known.length === 0) return []
  return tx
    .select({ sub: members.sub })
    .from(members)
    .where(and(eq(members.tenant, tenant), inArray(members.id, known), inArray(members.status, [...STANDING]), ne(members.sub, sub)))
}

/**
 * Log an entry, and ask those who were there too whether they were. One form
 * is one entry: sent again, as after an answer that was lost, it changes the
 * one it made to what it says now, and asks whoever it names now, but nobody
 * who has answered. `gone` where that one is not as the form left it any more:
 * it was struck or deleted, or its owner changed it since. Says how many are
 * asked by it.
 */
export const logHours = async (
  tenant: string,
  { sub, form, entry, loggedBy = null, with: named = [] }: { sub: string; /** What tells the form from the next. */ form: string; entry: Written; loggedBy?: string | null; /** Members, by their `id`. */ with?: readonly string[] }
): Promise<{ id: string; asked: number } | 'gone'> =>
  (await db()).transaction(async (tx) => {
    const id = idFrom('logged', tenant, sub, form)
    const [deleted] = await tx.select().from(hoursDeleted).where(and(eq(hoursDeleted.tenant, tenant), eq(hoursDeleted.id, id)))
    if (deleted) return 'gone'
    const [logged] = await tx.insert(hours).values({ tenant, id, sub, ...entry, loggedBy }).onConflictDoNothing().returning({ id: hours.id })
    if (!logged) {
      const kept = await heldFor(tx, tenant, id)
      if (!kept || (kept.changedAt && digestOf(kept) !== digestOf(entry))) return 'gone'
      await tx.update(hours).set(entry).where(and(eq(hours.tenant, tenant), eq(hours.id, id)))
    }
    const asked = (await namedBy(tx, tenant, sub, named)).map((one) => one.sub)
    await tx.delete(hoursAsked).where(and(eq(hoursAsked.tenant, tenant), eq(hoursAsked.entry, id), isNull(hoursAsked.answeredAt), asked.length > 0 ? notInArray(hoursAsked.sub, asked) : undefined))
    if (asked.length > 0) await tx.insert(hoursAsked).values(asked.map((one) => ({ tenant, entry: id, sub: one }))).onConflictDoNothing()
    return { id, asked: asked.length }
  })

/** What became of changing, deleting or striking an entry: it is not there any more, or not theirs to; or it is not as they had it before them, and how it is instead. */
export type Settled = 'done' | 'gone' | { changed: Written }

/** An entry, for as long as something is done with it: undefined where it is gone, or was struck. */
const heldFor = async (tx: Transaction, tenant: string, id: string): Promise<(Written & { sub: string; changedAt: Date | null }) | undefined> => {
  if (!UUID.test(id)) return undefined
  const [entry] = await tx
    .select()
    .from(hours)
    .where(and(eq(hours.tenant, tenant), eq(hours.id, id), isNull(hours.struckAt)))
    .for('update')
  return entry && { ...entry, startedAt: entry.startedAt?.slice(0, 5) ?? null }
}

/** Change one's own entry. `drawn` is how it stood as the form was drawn: changed to something else since, it is left alone. */
export const changeHours = async (tenant: string, sub: string, id: string, entry: Written, drawn: string): Promise<Settled> =>
  (await db()).transaction(async (tx) => {
    const kept = await heldFor(tx, tenant, id)
    if (!kept || kept.sub !== sub) return 'gone'
    if (digestOf(kept) === digestOf(entry)) return 'done'
    if (digestOf(kept) !== drawn) return { changed: kept }
    await tx
      .update(hours)
      .set({ ...entry, changedAt: sql`now()` })
      .where(and(eq(hours.tenant, tenant), eq(hours.id, id)))
    return 'done'
  })

/** Delete one's own entry. Nothing it said is kept, and nobody is asked about it any more. */
export const deleteHours = async (tenant: string, sub: string, id: string): Promise<void> =>
  (await db()).transaction(async (tx) => {
    const kept = await heldFor(tx, tenant, id)
    if (kept?.sub !== sub) return
    await tx.delete(hours).where(and(eq(hours.tenant, tenant), eq(hours.id, id)))
    await tx.insert(hoursDeleted).values({ tenant, id }).onConflictDoNothing()
  })

/** Have an entry of another member's count for nothing, as whoever may let people in. It stays, with who, when and why, and nobody is asked about it for as long as it does. */
export const strikeHours = async (tenant: string, by: string, id: string, because: string, drawn: string): Promise<Settled> =>
  (await db()).transaction(async (tx) => {
    const kept = await heldFor(tx, tenant, id)
    if (!kept || kept.sub === by) return 'gone'
    if (digestOf(kept) !== drawn) return { changed: kept }
    await tx
      .update(hours)
      .set({ struckAt: sql`now()`, struckBy: by, struckBecause: because })
      .where(and(eq(hours.tenant, tenant), eq(hours.id, id)))
    return 'done'
  })

/** Have it count again, as it was: whoever may strike one may put it back. That it was struck is kept, with who put it back and when. `read` is when it was struck, as they read it: one that was struck again since, for a reason they have not read, stays so. */
export const putBack = async (tenant: string, by: string, id: string, read: string): Promise<void> =>
  (await db()).transaction(async (tx) => {
    if (!UUID.test(id)) return
    const theirs = and(eq(hours.tenant, tenant), eq(hours.id, id))
    const [struck] = await tx.select().from(hours).where(and(theirs, isNotNull(hours.struckAt))).for('update')
    const struckAt = struck?.struckAt?.toISOString()
    if (!struck || struck.sub === by || !struckAt || struckAt !== read) return
    const undone = { struckAt, struckBy: struck.struckBy ?? '', because: struck.struckBecause ?? '', at: new Date().toISOString(), by }
    await tx
      .update(hours)
      .set({ struckAt: null, struckBy: null, struckBecause: null, undone: [...struck.undone, undone] })
      .where(theirs)
  })

/** What somebody is asked: whether they worked with whoever logged this. */
export interface Asked extends Written {
  /** The entry it is about. */
  id: string
  /** Who says so. */
  by: string | null
}

const waitingFor = (tenant: string, sub: string) => and(eq(hoursAsked.tenant, tenant), eq(hoursAsked.sub, sub), isNull(hoursAsked.answeredAt), gt(hoursAsked.createdAt, sql`now() - ${ASKED_DAYS} * interval '1 day'`))

/** The entry somebody is asked about, while it counts. */
const askedAbout = and(eq(hours.tenant, hoursAsked.tenant), eq(hours.id, hoursAsked.entry), isNull(hours.struckAt))

/** Everything that waits for somebody's answer, whichever was asked first. */
export const askedOf = async (tenant: string, sub: string): Promise<Asked[]> => {
  const found = await (await db())
    .select({ id: hours.id, day: hours.day, startedAt: hours.startedAt, minutes: hours.minutes, kind: hours.kind, what: hours.what, nickname: members.nickname, name: members.name })
    .from(hoursAsked)
    .innerJoin(hours, askedAbout)
    .innerJoin(members, and(eq(members.tenant, hours.tenant), eq(members.sub, hours.sub)))
    .where(waitingFor(tenant, sub))
    .orderBy(asc(hoursAsked.createdAt), asc(hours.id))
  return found.map(({ nickname, name, startedAt, ...one }) => ({ ...one, startedAt: startedAt?.slice(0, 5) ?? null, by: calledBy({ nickname, name }) }))
}

export const countAsked = async (tenant: string, sub: string): Promise<number> => {
  const [row] = await (await db()).select({ waiting: count() }).from(hoursAsked).innerJoin(hours, askedAbout).where(waitingFor(tenant, sub))
  return row.waiting
}

/**
 * They say whether they were there. With a yes it is theirs as well, as long
 * as they say it was, and as they read it: `drawn` is how the entry stood as
 * they were asked. Whoever asked is told of neither answer.
 *
 * `gone` where nobody asks any more, and `theirs` where they had said yes to
 * it before. A no is always taken.
 */
export const answerAsked = async (
  tenant: string,
  sub: string,
  id: string,
  answer: 'no' | { minutes: number; drawn: string; /** What `latestFor` says: for them, too, it is over by now. */ latest: string }
): Promise<'done' | 'gone' | 'theirs' | { changed: Written } | { wrong: Wrongs }> =>
  (await db()).transaction(async (tx) => {
    if (!UUID.test(id)) return 'gone'
    const theirs = addedFrom(tenant, sub, id)
    const entry = await heldFor(tx, tenant, id)
    const asked = and(waitingFor(tenant, sub), eq(hoursAsked.entry, id))
    if (!entry || (await tx.select().from(hoursAsked).where(asked)).length === 0) {
      const [there] = await tx.select({ id: hours.id }).from(hours).where(and(eq(hours.tenant, tenant), eq(hours.id, theirs)))
      return there ? 'theirs' : 'gone'
    }
    if (answer !== 'no') {
      if (digestOf(entry) !== answer.drawn) return { changed: entry }
      const { day, startedAt, kind, what } = entry
      const wrong = whenWrong(day, startedAt, answer.minutes, answer.latest)
      if (Object.keys(wrong).length > 0) return { wrong }
      await tx.insert(hours).values({ tenant, id: theirs, sub, day, startedAt, minutes: answer.minutes, kind, what, askedBy: entry.sub, askedAbout: id }).onConflictDoNothing()
    }
    await tx.update(hoursAsked).set({ answeredAt: sql`now()` }).where(asked)
    return 'done'
  })

/** Somebody's hours in a year beside everybody's, for whoever may let people in. */
export interface Tallied {
  /** What their record goes by. */
  id: string
  name: string | null
  status: Member['status']
  isYou: boolean
  year: Minutes
  /** Of the month asked about. */
  month: Minutes
}

/** Everybody's hours in a year, and in a month of it, by name. Those whose membership is on hold only where they have any. */
export const everybodysHours = async (tenant: string, { sub }: Pick<Looking, 'sub'>, locale: string, year: number, month: string): Promise<Tallied[]> => {
  const database = await db()
  const [people, sums] = await Promise.all([
    database.select({ id: members.id, sub: members.sub, nickname: members.nickname, name: members.name, status: members.status }).from(members).where(eq(members.tenant, tenant)),
    database
      .select({
        sub: hours.sub,
        kind: hours.kind,
        year: sql<number>`sum(${hours.minutes})::int`,
        month: sql<number>`coalesce(sum(${hours.minutes}) filter (where to_char(${hours.day}, 'YYYY-MM') = ${month}), 0)::int`,
      })
      .from(hours)
      .where(and(eq(hours.tenant, tenant), ofYear(year), isNull(hours.struckAt)))
      .groupBy(hours.sub, hours.kind),
  ])
  const tallied = new Map(people.map((member) => [member.sub, { year: { ...NO_MINUTES }, month: { ...NO_MINUTES } }]))
  for (const { sub: whose, kind, ...sum } of sums) {
    const one = tallied.get(whose)
    if (one) [one.year[kind], one.month[kind]] = [sum.year, sum.month]
  }
  const { compare } = new Intl.Collator(locale, { numeric: true })
  return people
    .map((member): Tallied => ({ id: member.id, name: calledBy(member), status: member.status, isYou: member.sub === sub, ...tallied.get(member.sub)! }))
    .filter((one) => inStanding(one) || one.year.open + one.year.work > 0)
    .sort((one, other) => Number(one.name === null) - Number(other.name === null) || compare(one.name ?? '', other.name ?? '') || (one.id < other.id ? -1 : 1))
}

/** The member whose record this is, by what it goes by. */
export const memberById = async (tenant: string, id: string): Promise<Member | undefined> => {
  if (!UUID.test(id)) return undefined
  const [member] = await (await db()).select().from(members).where(and(eq(members.tenant, tenant), eq(members.id, id)))
  return member
}

/** Which year an address is about: one there has been, or that somebody is in already, east of here, and logged something in. */
export const yearAt = (segment: string, thisYear: number, years: readonly number[]): number | undefined => (/^20\d\d$/.test(segment) && (Number(segment) <= thisYear || years.includes(Number(segment))) ? Number(segment) : undefined)
