import { and, asc, eq, inArray, isNull, sql } from 'drizzle-orm'
import { keepChange, oneAtATime } from './changes.ts'
import { speaksForSite } from './config.ts'
import { db, type Executor, type Transaction } from './db.ts'
import { bodiesSaid, wordOf, type SaidBodies, type SaidCommittee, type Word } from './policy.ts'
import { committeeAsks, committeeResults, committees, committeeSteps, members, type HeldMeeting } from './schema.ts'
import { committeeNamed, idOfName, isSameCommittee, isSeated, isSeatOn, isTitle, madeOf, seatAmong, type Named } from './seats.ts'
import { signsInAgain } from './signals.ts'
import type { Site } from './site.ts'

/**
 * Who is on which committee, since when, and how they came to it: by what a
 * meeting decided, by themselves where the documents leave it open, by whoever
 * heads it, or by whoever keeps the list of members.
 *
 * Which committees there are, and what each is for, comes from the
 * organization's documents. One that a meeting only just created is in none
 * yet: it is known by its name until it is, and is the same one then.
 *
 * What the other services and the other members are told is what it always
 * was: a committee's name, among what somebody is to the organization
 * (`roles`). So those say who is on it, also of whoever was there before any
 * of this was kept, and each step in `members_committee_steps` changes them
 * with it.
 *
 * Whoever heads a committee holds a position besides, which is none of this:
 * see `seats.ts` for how one is told from the other.
 */

export type CommitteeRow = typeof committees.$inferSelect
type Step = typeof committeeSteps.$inferInsert
export type How = Step['how']

/** A committee there is. */
export interface Committee extends Omit<SaidCommittee, 'id'> {
  /** What it goes by: its id in the documents, or what is made of its name. */
  id: string
  /** Set where no document has it. */
  isUnsaid?: true
}

/** The day it is, as steps go by it. */
export const today = (): string => new Date().toISOString().slice(0, 10)

export const allRows = (executor: Executor, tenant: string): Promise<CommitteeRow[]> => executor.select().from(committees).where(eq(committees.tenant, tenant)).orderBy(asc(committees.createdAt), asc(committees.id))

export const asNamed = ({ goesBy, name }: CommitteeRow): Named => ({ id: goesBy, name })
const unsaidOf = ({ id, name }: Named): Committee => ({ id, name, does: null, joining: null, meets: null, isUnsaid: true })

const isThis = (row: CommitteeRow, committee: Named): boolean => row.goesBy === committee.id || isSameCommittee(asNamed(row), committee)

/** Whether the documents had it, and no longer do. */
export const isOver = ({ saidAt, endedAt }: Pick<CommitteeRow, 'saidAt' | 'endedAt'>): boolean => saidAt !== null && endedAt !== null && endedAt >= saidAt

/** Of what the documents have and what is kept, which is which: by what each goes by first, as two can have changed names. */
const matched = (said: readonly SaidCommittee[], rows: readonly CommitteeRow[]) => {
  const left = [...rows]
  const take = (is: (row: CommitteeRow) => boolean) => {
    const at = left.findIndex(is)
    return at < 0 ? undefined : left.splice(at, 1)[0]
  }
  const byId = said.map((one) => take((row) => row.goesBy === one.id))
  return { pairs: said.map((one, at) => ({ said: one, row: byId[at] ?? take((row) => isThis(row, one)) })), left }
}

/** Every role that somebody has here. */
export const rolesHere = async (executor: Executor, tenant: string): Promise<string[]> => {
  const found = await executor.selectDistinct({ role: sql<string>`jsonb_array_elements_text(${members.roles})` }).from(members).where(eq(members.tenant, tenant))
  return found.map(({ role }) => role).sort()
}

const UNREAD: Pick<SaidBodies, 'committees' | 'isAll' | 'revision'> = { committees: [], isAll: false }

/**
 * The committees there are: those in the documents, those that a meeting
 * created and no document has yet, and those that somebody is on and nothing
 * else is known of. One that the documents had, and no longer have, is over.
 */
export const committeesHere = async (site: Site): Promise<Committee[]> => {
  const { tenant } = site
  const database = await db()
  const [said, kept] = await Promise.all([bodiesSaid(site).then((bodies) => bodies ?? UNREAD), allRows(database, tenant)])
  const rows = (await putInStep(site, said, kept)) ? await allRows(database, tenant) : kept
  const { left } = matched(said.committees, rows)
  // Where not all of the documents could be read, one that is not among them is still there.
  const unsaid = left.filter((row) => !isOver(row) && (row.saidAt === null || !said.isAll)).sort((one, other) => (one.name < other.name ? -1 : 1))
  const found = [...said.committees, ...unsaid.map(asNamed).map(unsaidOf)]
  for (const one of (await rolesHere(database, tenant)).flatMap((role) => committeeNamed(role) ?? [])) if (![...found, ...left.filter((row) => !isOver(row)).map(asNamed)].some((other) => isSameCommittee(one, other))) found.push(unsaidOf(one))
  return found
}

/** Whether a committee is written down here, whatever became of it since. */
export const isWrittenDown = async (tenant: string, committee: Named): Promise<boolean> => (await allRows(await db(), tenant)).some((row) => isThis(row, committee))

type Pair = ReturnType<typeof matched>['pairs'][number]
const SAYS_ALL: Word = { ends: () => true, bringsBack: () => true }

/** Have what is kept say what the documents do: which committees there are, what each is called, and which are over. Whether there was anything to do. */
const putInStep = async (site: Site, said: Pick<SaidBodies, 'committees' | 'isAll' | 'revision'>, kept: readonly CommitteeRow[]): Promise<boolean> => {
  const { tenant } = site
  const isAnother = ({ said: one, row }: Pair) => !row || row.saidAt === null || isOver(row) || row.goesBy !== one.id || row.name !== one.name
  const now = matched(said.committees, kept)
  const might = said.isAll ? now.left.filter((row) => row.saidAt !== null && !isOver(row)) : []
  if (!speaksForSite() || (!now.pairs.some(isAnother) && might.length === 0)) return false
  const word = said.revision === undefined ? SAYS_ALL : await wordOf(site, said.revision)
  if (!word) return false
  const isNews = (pair: Pair) => isAnother(pair) && !(pair.row && isOver(pair.row) && !word.bringsBack(pair.row.endedAt!))
  const ended = new Set(might.filter(({ saidAt }) => word.ends(saidAt!)).map(({ id }) => id))
  if (!now.pairs.some(isNews) && ended.size === 0) return false
  await (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    const rows = await allRows(tx, tenant)
    const { pairs, left } = matched(said.committees, rows)
    for (const { said: one, row } of pairs) {
      const { id: goesBy, name } = one
      if (!row) await tx.insert(committees).values({ tenant, goesBy, name, saidAt: sql`now()` })
      else if (isNews({ said: one, row })) await tx.update(committees).set({ goesBy, name, saidAt: row.saidAt === null || isOver(row) ? sql`now()` : row.saidAt }).where(and(eq(committees.tenant, tenant), eq(committees.id, row.id)))
    }
    await rename(tx, tenant, rows, new Map(pairs.flatMap(({ said: { name }, row }) => (row && row.name !== name ? [[row.id, name]] : []))))
    for (const row of left) if (ended.has(row.id) && row.saidAt !== null && !isOver(row)) await end(tx, tenant, row, rows)
  })
  return true
}

/** Whoever has one of some roles, each held for this transaction. */
const membersWith = (tx: Transaction, tenant: string, roles: readonly string[]) =>
  tx
    .select()
    .from(members)
    .where(and(eq(members.tenant, tenant), sql`exists (select 1 from jsonb_array_elements_text(${members.roles}) as theirs where theirs in ${[...roles, '']})`))
    .orderBy(members.sub)
    .for('no key update')

/** Some committees are called something else from now on, each by its row: whoever is on one is so by that name, however their role said it before. */
const rename = async (tx: Transaction, tenant: string, rows: readonly CommitteeRow[], names: ReadonlyMap<string, string>): Promise<void> => {
  if (names.size === 0) return
  const there = rows.filter((row) => !isOver(row)).map((row) => ({ ...asNamed(row), row }))
  const became = new Map((await rolesHere(tx, tenant)).flatMap((role) => {
    const { row } = seatAmong(role, there) ?? {}
    const name = row && names.get(row.id)
    return name ? [[role, { name, committee: row.id }]] : []
  }))
  for (const { sub, roles, positions } of await membersWith(tx, tenant, [...became.keys()])) {
    const after: string[] = []
    for (const role of roles) {
      const { name, committee } = became.get(role) ?? {}
      // What they hold is no less theirs for a committee that was called the same.
      if (!name || isTitle(role, positions)) after.push(role)
      if (name && (!isTitle(role, positions) || (await lastSteps(tx, tenant, committee!, [sub])).get(sub)?.isOn)) after.push(name)
    }
    await tx.update(members).set({ roles: [...new Set(after)], updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    await signsInAgain(tx, tenant, sub)
  }
}

/** A committee is over: nobody is on it from now on, or asks to be, and the record keeps that it was the documents that ended it. */
const end = async (tx: Transaction, tenant: string, row: CommitteeRow, rows: readonly CommitteeRow[]): Promise<void> => {
  const there = rows.filter((one) => !isOver(one)).map((one) => ({ ...asNamed(one), row: one }))
  const seats = (await rolesHere(tx, tenant)).filter((role) => seatAmong(role, there)?.row.id === row.id)
  const stepped = await tx.selectDistinct({ sub: committeeSteps.sub }).from(committeeSteps).where(and(eq(committeeSteps.tenant, tenant), eq(committeeSteps.committee, row.id)))
  const people = await membersAmong(tx, tenant, [...(await membersWith(tx, tenant, seats)), ...stepped].map(({ sub }) => sub))
  await writeBefore(tx, tenant, row, people)
  const last = await lastSteps(tx, tenant, row.id, people.map(({ sub }) => sub))
  const steps = people.flatMap(({ sub }): Step[] => (last.get(sub)?.isOn ? [{ tenant, committee: row.id, sub, isOn: false, how: 'documents', day: dayAfter(last.get(sub)) }] : []))
  if (steps.length > 0) await tx.insert(committeeSteps).values(steps)
  await tx.delete(committeeAsks).where(and(eq(committeeAsks.tenant, tenant), eq(committeeAsks.committee, row.id)))
  await settleSteps(tx, tenant, [row], people, 'documents', {})
  await tx.update(committees).set({ endedAt: sql`now()` }).where(and(eq(committees.tenant, tenant), eq(committees.id, row.id)))
}

/** What is kept of a committee: from now on, where nothing was. `createdBy` is the result that says so, where a meeting created it. */
export const rowOf = async (tx: Transaction, tenant: string, { id, name }: { id?: string; name: string }, createdBy?: string): Promise<CommitteeRow> => {
  const rows = await allRows(tx, tenant)
  const goesBy = id ?? idOfName(name) ?? madeOf(name)
  const found = rows.find((row) => row.goesBy === goesBy) ?? rows.find((row) => isThis(row, { id: goesBy, name }))
  if (found) return found
  const [made] = await tx.insert(committees).values({ tenant, goesBy, name, createdBy }).returning()
  return made
}

/** What somebody is to the organization once they are on a committee, or no longer are. What they are besides stays, as whoever heads it, or holds a position that is called the same. */
export const rolesWith = ({ roles, positions }: Pick<Held, 'roles' | 'positions'>, committee: Named, isOn: boolean): string[] => {
  if (!isOn) return roles.filter((role) => !isSeatOn(role, committee) || isTitle(role, positions))
  return roles.some((role) => isSeatOn(role, committee)) ? [...roles] : [...roles, committee.name]
}

const inOrder = [sql`${committeeSteps.day} nulls first`, asc(committeeSteps.at), asc(committeeSteps.id)]

/** The last step of each of some people, which says whether they are on a committee; whoever has taken none is not in it. */
export const lastSteps = async (tx: Executor, tenant: string, committee: string, subs: readonly string[]): Promise<Map<string, { isOn: boolean; day: string | null }>> => {
  const steps = await tx
    .select({ sub: committeeSteps.sub, isOn: committeeSteps.isOn, day: committeeSteps.day })
    .from(committeeSteps)
    .where(and(eq(committeeSteps.tenant, tenant), eq(committeeSteps.committee, committee), inArray(committeeSteps.sub, [...subs])))
    .orderBy(...inOrder)
  return new Map(steps.map(({ sub, ...last }) => [sub, last]))
}

/** Whether somebody is on a committee: by their roles, and where a position they hold is called the same, by the last step they took. */
export const isOnIt = async (executor: Executor, tenant: string, person: Pick<Held, 'sub' | 'roles' | 'positions'>, committee: Named): Promise<boolean> => {
  const seated = isSeated(person, committee)
  if (seated !== undefined) return seated
  const row = (await allRows(executor, tenant)).find((one) => isThis(one, committee))
  return row !== undefined && ((await lastSteps(executor, tenant, row.id, [person.sub])).get(person.sub)?.isOn ?? false)
}

/** The day of a step somebody takes now: never one before their last, as where a meeting was held, tomorrow can have begun. */
const dayAfter = (last: { day: string | null } | undefined): string => (last?.day && last.day > today() ? last.day : today())

/** Those of some people who are members, one after the other, each held for this transaction. */
export const membersAmong = (tx: Transaction, tenant: string, subs: readonly string[]) =>
  tx
    .select()
    .from(members)
    .where(and(eq(members.tenant, tenant), inArray(members.sub, [...new Set(subs)])))
    .orderBy(members.sub)
    .for('no key update')

type Held = Awaited<ReturnType<typeof membersAmong>>[number]

/**
 * Before something is written of a committee: whoever is on it by their roles
 * alone, as they were before any of this was kept, has that written down, so
 * that what comes after is a change of something. When it was is not known.
 */
export const writeBefore = async (tx: Transaction, tenant: string, committee: CommitteeRow, people: readonly Held[]): Promise<void> => {
  if (people.length === 0) return
  const last = await lastSteps(tx, tenant, committee.id, people.map(({ sub }) => sub))
  const missing = people.flatMap((person): Step[] => {
    const { sub } = person
    const isOn = isSeated(person, asNamed(committee))
    return isOn === undefined || isOn === (last.get(sub)?.isOn ?? false) ? [] : [{ tenant, committee: committee.id, sub, isOn, how: 'before', day: last.has(sub) ? dayAfter(last.get(sub)) : null }]
  })
  if (missing.length > 0) await tx.insert(committeeSteps).values(missing)
}

/** Have what some people are to the organization say who of them is on some committees, as the steps have it. */
export const settleSteps = async (tx: Transaction, tenant: string, rows: readonly CommitteeRow[], people: readonly Held[], through: Parameters<typeof keepChange>[1], by: Parameters<typeof keepChange>[4]): Promise<void> => {
  const roles = new Map(people.map((person) => [person.sub, person.roles]))
  for (const row of rows) {
    const last = await lastSteps(tx, tenant, row.id, people.map(({ sub }) => sub))
    for (const { sub, positions } of people) roles.set(sub, rolesWith({ roles: roles.get(sub)!, positions }, asNamed(row), last.get(sub)?.isOn ?? false))
  }
  for (const before of people) {
    const after = { ...before, roles: roles.get(before.sub)! }
    if (JSON.stringify(after.roles) === JSON.stringify(before.roles)) continue
    await tx.update(members).set({ roles: after.roles, updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, before.sub)))
    await keepChange(tx, through, after, before, by)
    await signsInAgain(tx, tenant, before.sub)
  }
}

/** Whoever comes to be on a committee asks for nothing any more. */
export const noLongerAsks = async (tx: Transaction, tenant: string, committee: string, subs: readonly string[]): Promise<void> => {
  if (subs.length > 0) await tx.delete(committeeAsks).where(and(eq(committeeAsks.tenant, tenant), eq(committeeAsks.committee, committee), inArray(committeeAsks.sub, [...subs])))
}

/** A member comes to be on a committee, or leaves it, in a transaction that has them and changes nobody else meanwhile: what they are to the organization from then on, for whoever calls this to keep, or undefined where it was so already. */
export const stepIn = async (tx: Transaction, tenant: string, committee: Named, person: Held, isOn: boolean, { how, by }: { how: How; by?: string }): Promise<string[] | undefined> => {
  const row = await rowOf(tx, tenant, committee)
  await writeBefore(tx, tenant, row, [person])
  if (isOn) await noLongerAsks(tx, tenant, row.id, [person.sub])
  const last = (await lastSteps(tx, tenant, row.id, [person.sub])).get(person.sub)
  if ((last?.isOn ?? false) === isOn) return undefined
  await tx.insert(committeeSteps).values({ tenant, committee: row.id, sub: person.sub, isOn, how, changedBy: by, day: dayAfter(last) })
  return rolesWith(person, asNamed(row), isOn)
}

/** Whether something was done; or not, as they are no member any more, or it was so already. */
export type Stepped = 'done' | 'same' | 'gone'

/** One member comes to be on a committee, or leaves it, by somebody's hand. */
export const step = async (tenant: string, committee: Named, sub: string, isOn: boolean, { how, by }: { how: 'self' | 'asked'; by?: string }): Promise<Stepped> =>
  (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    const [before] = await membersAmong(tx, tenant, [sub])
    if (!before) return 'gone'
    const roles = await stepIn(tx, tenant, committee, before, isOn, { how, by })
    if (!roles) return 'same'
    await tx.update(members).set({ roles, updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    await keepChange(tx, how === 'self' ? 'self' : 'member', { ...before, roles }, before, { changedBy: by })
    await signsInAgain(tx, tenant, sub)
    return 'done'
  })

/** Ask whoever heads a committee to be on it: once more, where that one said no before. */
export const askToJoin = async (tenant: string, committee: Named, sub: string): Promise<void> =>
  (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    const row = await rowOf(tx, tenant, committee)
    await tx
      .insert(committeeAsks)
      .values({ tenant, committee: row.id, sub })
      .onConflictDoUpdate({ target: [committeeAsks.tenant, committeeAsks.committee, committeeAsks.sub], set: { askedAt: sql`case when ${committeeAsks.declinedAt} is null then ${committeeAsks.askedAt} else now() end`, declinedAt: null } })
  })

const theirAsk = (tenant: string, committee: string, sub: string) => and(eq(committeeAsks.tenant, tenant), eq(committeeAsks.committee, committee), eq(committeeAsks.sub, sub))

/** Take back having asked, or turn somebody down. Neither changes anything where they no longer ask. */
export const takeBackAsk = async (tenant: string, committee: Named, sub: string): Promise<void> => {
  const database = await db()
  const row = (await allRows(database, tenant)).find((one) => isThis(one, committee))
  if (row) await database.delete(committeeAsks).where(theirAsk(tenant, row.id, sub))
}
export const declineAsk = async (tenant: string, committee: Named, sub: string): Promise<void> => {
  const database = await db()
  const row = (await allRows(database, tenant)).find((one) => isThis(one, committee))
  if (row) await database.update(committeeAsks).set({ declinedAt: sql`now()` }).where(and(theirAsk(tenant, row.id, sub), isNull(committeeAsks.declinedAt)))
}

/** Whether somebody asks to be on a committee, and was not told no. */
export const isAsking = async (tenant: string, committee: Named, sub: string): Promise<boolean> => (await asksAt(tenant)).some((one) => one.sub === sub && one.declinedAt === null && isSameCommittee(one.committee, committee))

export interface Ask {
  committee: Named
  sub: string
  askedAt: Date
  declinedAt: Date | null
}

/** Everybody who asks to be on one, or was told no lately: whoever has waited longest first. */
export const asksAt = async (tenant: string): Promise<Ask[]> => {
  const found = await (await db())
    .select({ goesBy: committees.goesBy, name: committees.name, sub: committeeAsks.sub, askedAt: committeeAsks.askedAt, declinedAt: committeeAsks.declinedAt })
    .from(committeeAsks)
    .innerJoin(committees, and(eq(committees.tenant, committeeAsks.tenant), eq(committees.id, committeeAsks.committee)))
    .where(eq(committeeAsks.tenant, tenant))
    .orderBy(asc(committeeAsks.askedAt), asc(committeeAsks.sub))
  return found.map(({ goesBy, name, ...ask }) => ({ ...ask, committee: { id: goesBy, name } }))
}

/** How somebody who is on a committee came to be, and when: from the last time that they were not. */
export interface Since {
  /** Null where it is not known. */
  day: string | null
  how: How
  meeting: HeldMeeting | null
}

/** Since when each is on each committee, by its row and their account. */
export const sinceWhen = async (tenant: string): Promise<(committee: Named, sub: string) => Since | undefined> => {
  const database = await db()
  const [rows, steps] = await Promise.all([
    allRows(database, tenant),
    database
      .select({ committee: committeeSteps.committee, sub: committeeSteps.sub, isOn: committeeSteps.isOn, how: committeeSteps.how, day: committeeSteps.day, meeting: committeeResults.meeting })
      .from(committeeSteps)
      .leftJoin(committeeResults, and(eq(committeeResults.tenant, committeeSteps.tenant), eq(committeeResults.uid, committeeSteps.result)))
      .where(eq(committeeSteps.tenant, tenant))
      .orderBy(...inOrder),
  ])
  const since = new Map<string, Since>()
  for (const { committee, sub, isOn, how, day, meeting } of steps) {
    const key = `${committee} ${sub}`
    if (!isOn) since.delete(key)
    else if (!since.has(key)) since.set(key, { how, day, meeting })
  }
  return (committee, sub) => {
    const row = rows.find((one) => isThis(one, committee))
    return row && since.get(`${row.id} ${sub}`)
  }
}
