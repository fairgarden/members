import { and, asc, eq, inArray, isNull, lt, lte, or, sql } from 'drizzle-orm'
import { keepChange, oneAtATime } from './changes.ts'
import { allRows, asNamed, committeesHere, lastSteps, membersAmong, rowOf, writeBefore } from './committees.ts'
import { speaksForSite } from './config.ts'
import { db, type Transaction } from './db.ts'
import { askIdService, IdServiceError } from './id-service.ts'
import { withoutValues } from './log.ts'
import { positionsSaid, type SaidPosition } from './policy.ts'
import { members, membershipChanges, organizations, positionSites, roll, type HeldMeeting, type HeldPosition, type ListedPosition } from './schema.ts'
import { committeeNamed, committeeOver, isSeated, isSeatOn, nameOf, seatAmong, type Named } from './seats.ts'
import type { Site } from './site.ts'

/**
 * Who holds which position: the president, a director, whoever heads a
 * committee. The id service keeps that, on every site: a meeting decides it,
 * or somebody the organization's documents let writes it down there, and
 * nobody changes it here.
 *
 * It is asked who holds what as it says that somebody's positions changed, as
 * somebody becomes a member, and of everybody once a day. What it said last is
 * kept with each member, in `positions`, and holds while it can't be asked.
 * The titles are among what a member is to the organization (`roles`), so
 * whatever goes by those goes by these.
 *
 * Before there was any of this, a position was a role like any other, kept
 * here. Those are handed over to it once, and until it has taken them they go
 * on being what they were: also where the id service is of a release that
 * knows nothing of positions. What is left here then is who is on which
 * committee: see `committees.ts`.
 */

const PATIENCE_MS = 15_000
/** How often it is asked about everybody, in case something it said was lost. */
const EVERY_S = 24 * 60 * 60
/** While one process asks, no other does. */
const LEASE_S = 120
const FIRST_WAIT_S = 60
const LONGEST_WAIT_S = 60 * 60
/** What it takes at once. */
const MOST = 2000
/** An address of these is not to be read as one: `positions.id` of the id service. */
const GOES_BY = /^[\p{L}\p{N}][\p{L}\p{M}\p{N}-]{0,99}$/u

interface Holder extends HeldPosition {
  account: string
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const dayIn = (value: unknown): string | null => (typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) ? value : null)
const meetingIn = (value: unknown): HeldMeeting | null =>
  isObject(value) && [value.body, value.name, value.heldOn, value.url].every((one) => typeof one === 'string') && /^https?:/.test(String(value.url))
    ? { body: String(value.body), name: String(value.name), heldOn: String(value.heldOn), url: String(value.url) }
    : null

/** Whether the id service is one of a release that has no such thing. */
const isOlder = (error: unknown): boolean => error instanceof IdServiceError && [404, 405, 501].includes(error.status)

/** Who holds what today, of some people or of everybody. */
const askHolders = async (site: Site, accounts?: readonly string[], patienceMs = PATIENCE_MS): Promise<Holder[]> => {
  const answer = await askIdService(site, { kind: 'PositionReview', path: 'positionreviews', type: 'fg-position+jwt', spec: accounts ? { accounts } : {}, patienceMs })
  const { status } = JSON.parse(answer) as { status?: { holders?: unknown } }
  if (!Array.isArray(status?.holders)) throw new Error('The id service did not say who holds what')
  return status.holders.flatMap((one: unknown): Holder[] => {
    if (!isObject(one) || !isObject(one.position)) return []
    const { account, from, until, meeting } = one
    const { id, title } = one.position
    return typeof account === 'string' && typeof id === 'string' && typeof title === 'string' && title.trim() ? [{ account, id, title: title.trim(), from: dayIn(from), until: dayIn(until), meeting: meetingIn(meeting) }] : []
  })
}

const isAmongTitles = (role: string, titles: ReadonlySet<string>): boolean => titles.has(nameOf(role))

/** What somebody is besides the positions they hold, or held. */
const besides = (roles: readonly string[], ...held: readonly (readonly { title: string }[])[]): string[] => {
  const titles = new Set(held.flat().map(({ title }) => nameOf(title)))
  return roles.filter((role) => !isAmongTitles(role, titles))
}

/** What a member is told by this service, which has no say in the positions: those the id service adds itself. */
export const besidesPositions = ({ roles, positions }: { roles: readonly string[]; positions: readonly HeldPosition[] }): string[] => besides(roles, positions)

/** Whether two of them are the one position: by what it goes by, or, where the documents have it go by something else by now, by its title and the meeting that gave it to them. */
const isSame = (one: HeldPosition, other: HeldPosition): boolean => one.id === other.id || (one.meeting !== null && one.meeting.url === other.meeting?.url && nameOf(one.title) === nameOf(other.title))

/** What of an answer is news: the meeting that gave somebody what they have now and did not have before, if one did. */
const newest = (before: readonly HeldPosition[], now: readonly HeldPosition[]): HeldMeeting | null => now.find((one) => one.meeting !== null && !before.some((other) => isSame(one, other)))?.meeting ?? null

/** The committees somebody is on that are called as a position is which they hold, or held: theirs whatever becomes of that. */
const calledTheSame = async (tx: Transaction, tenant: string, person: typeof members.$inferSelect, positions: readonly HeldPosition[]): Promise<Named[]> => {
  const found: Named[] = []
  for (const { title } of [...person.positions, ...positions]) {
    const called = committeeNamed(title)
    const row = seatAmong(title, (await allRows(tx, tenant)).map((one) => ({ ...asNamed(one), row: one })))?.row ?? (called && isSeated(person, called) ? await rowOf(tx, tenant, called) : undefined)
    if (!row) continue
    // Until now their role alone said it, which is the position's name from now on.
    await writeBefore(tx, tenant, row, [person])
    if ((await lastSteps(tx, tenant, row.id, [person.sub])).get(person.sub)?.isOn) found.push(asNamed(row))
  }
  return found
}

/** Keep what the id service said, of some people or of everybody, as it was asked at a moment: of each only where nothing it was asked later is kept. */
const keepAnswer = async (tenant: string, askedAt: Date, holders: readonly Holder[], accounts?: readonly string[]): Promise<void> =>
  (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    const older = and(eq(members.tenant, tenant), or(isNull(members.positionsAt), lt(members.positionsAt, askedAt)), accounts ? inArray(members.sub, [...accounts]) : undefined)
    const people = await tx.select().from(members).where(older).orderBy(asc(members.sub)).for('no key update')
    for (const before of people) {
      const positions = holders.filter(({ account }) => account === before.sub).map(({ account: _theirs, ...position }) => position)
      if (JSON.stringify(positions) === JSON.stringify(before.positions)) continue
      const titles = positions.map(({ title }) => title)
      const roles = [...titles.filter((title, at) => titles.findIndex((other) => nameOf(other) === nameOf(title)) === at), ...besides(before.roles, before.positions, positions)]
      for (const committee of await calledTheSame(tx, tenant, before, positions)) if (!roles.some((role) => isSeatOn(role, committee))) roles.push(committee.name)
      const after = { ...before, roles }
      await tx.update(members).set({ positions, ...(JSON.stringify(roles) === JSON.stringify(before.roles) ? {} : { roles, updatedAt: sql`now()` }) }).where(and(eq(members.tenant, tenant), eq(members.sub, before.sub)))
      // The id service has them sign in again wherever they are to be known by it, so nobody is told of it from here.
      const meeting = newest(before.positions, positions)
      // The first answer is what they had already.
      await keepChange(tx, meeting ? 'meeting' : 'id', after, before, meeting ? { meeting } : {}, { isNews: before.positionsAt !== null })
    }
    if (people.length > 0) await tx.update(members).set({ positionsAt: askedAt }).where(older)
  })

/** Ask it about somebody, or about some, and keep what it says. It throws where it can't be asked. */
export const askPositions = async (site: Site, accounts?: readonly string[], patienceMs?: number): Promise<void> => {
  const { rows } = await (await db()).execute<{ now: string | Date }>(sql`select clock_timestamp() as now`)
  const askedAt = new Date(rows[0].now)
  await keepAnswer(site.tenant, askedAt, await askHolders(site, accounts, patienceMs), accounts)
}

/** How long somebody waits, once, for the positions they have to be theirs here too. */
const QUICK_MS = 4000

/** Ask about somebody who is a member from this moment on, and holds something by the list the organization began with: they would find nothing to do here otherwise. Where it can't be asked just now, that is done behind their next page. */
export const askAtOnce = async (site: Site, sub: string): Promise<void> => {
  if (!speaksForSite() || !(await arePositionsKeptThere(site.tenant))) return
  await askPositions(site, [sub], QUICK_MS).catch((error: unknown) => console.warn('[members] the id service could not be asked which positions somebody holds', withoutValues(error)))
}

/** What somebody is to the organization, told apart: the positions, and the committees. */
interface Apart {
  positions: SaidPosition[]
  /** As they are kept from now on: the committee that somebody heads, too, who is on it whether or not they head it. */
  committees: string[]
}

/** Tells roles apart, by the documents and by what they are called. */
const apart =
  (committees: readonly Named[], said: readonly SaidPosition[]) =>
  (roles: readonly string[]): Apart => {
    const found: Apart = { positions: [], committees: [] }
    const add = (committee: string) => {
      if (!found.committees.some((other) => nameOf(other) === nameOf(committee))) found.committees.push(committee)
    }
    for (const role of roles) {
      const name = nameOf(role)
      const known = said.find(({ id, title }) => nameOf(title) === name || id === name)
      if (!known && (committees.some((one) => isSeatOn(role, one)) || committeeNamed(role))) {
        add(role)
        continue
      }
      const position = known ?? { id: name.slice(0, 100), title: role.trim().slice(0, 200) }
      // One without a letter or a digit is a position by no name that anybody could look up.
      if (GOES_BY.test(position.id) && !found.positions.some(({ id }) => id === position.id)) found.positions.push(position)
      const over = committeeOver(role, committees)
      if (over && !roles.some((other) => isSeatOn(other, over))) add(over.name)
    }
    return found
  }

const tellingApart = async (site: Site): Promise<ReturnType<typeof apart> | undefined> => {
  const [said, committees] = await Promise.all([positionsSaid(site), committeesHere(site)])
  // Without its documents a committee can look like a position, which is handed over for good.
  return said && apart(committees, said)
}

export type PositionSite = typeof positionSites.$inferSelect

/** How it stands with a site's positions: undefined before anything was asked. */
export const positionSiteOf = async (tenant: string): Promise<PositionSite | undefined> => {
  const [found] = await (await db()).select().from(positionSites).where(eq(positionSites.tenant, tenant))
  return found
}

/** Whether it is the id service, and nobody here, that says who holds what. */
export const arePositionsKeptThere = async (tenant: string): Promise<boolean> => (await positionSiteOf(tenant))?.handedOverAt != null

/** What is put down of anybody on the list that the organization is set up with: their roles, told apart where the id service was told of the positions before, which it is once. Any that are put down after that are given there, by hand. */
export const listing = async (site: Site): Promise<(roles: readonly string[]) => { roles: string[]; positions: ListedPosition[] }> => {
  const tell = (await arePositionsKeptThere(site.tenant)) ? await tellingApart(site) : undefined
  return (roles) => {
    if (!tell) return { roles: [...roles], positions: [] }
    const { positions, committees } = tell(roles)
    return { roles: committees, positions: positions.map(({ title }) => ({ title, isUntold: true })) }
  }
}

/** All that somebody on that list is to the organization, by its words. */
export const wordsOfListed = ({ roles, positions }: { roles: readonly string[]; positions: readonly ListedPosition[] }): string[] => [...positions.map(({ title }) => title), ...roles]

/** Since when somebody has had each of their roles, where a change of it was kept. */
const daysOf = async (tenant: string): Promise<(sub: string, role: string) => string | null> => {
  const changes = await (await db())
    .select({ sub: membershipChanges.sub, before: membershipChanges.rolesBefore, roles: membershipChanges.roles, at: membershipChanges.changedAt })
    .from(membershipChanges)
    .where(eq(membershipChanges.tenant, tenant))
    .orderBy(asc(membershipChanges.changedAt))
  const since = new Map<string, string>()
  for (const { sub, before, roles, at } of changes) for (const role of roles) if (!before.some((one) => nameOf(one) === nameOf(role))) since.set(JSON.stringify([sub, nameOf(role)]), at.toISOString().slice(0, 10))
  return (sub, role) => since.get(JSON.stringify([sub, nameOf(role)])) ?? null
}

/** `kept` where they are the id service's by now, or were already; `older` where it is one that has no positions; and `away` where it, or the documents, can't be asked. */
export type HandedOver = 'kept' | 'older' | 'away'

interface Founding {
  account?: string
  email?: string
  position: SaidPosition
  from: string | null
}

/** Whom the id service has no account of, by their place in what was sent. */
const notThere = (error: unknown): Set<number> | undefined => {
  if (!(error instanceof IdServiceError) || error.status !== 422) return undefined
  try {
    const { details } = JSON.parse(error.answer) as { details?: { causes?: { reason?: unknown; field?: unknown }[] } }
    const causes = (details?.causes ?? []).filter(({ reason }) => reason === 'AccountNotHere')
    const at = causes.flatMap(({ field }) => /^spec\.positions\.(\d+)\./.exec(String(field))?.[1] ?? []).map(Number)
    return at.length > 0 && at.length === details?.causes?.length ? new Set(at) : undefined
  } catch {
    return undefined
  }
}

/** Send it who holds what. Whoever it has no account of can hold nothing there, and is left out. */
const send = async (site: Site, all: readonly Founding[]): Promise<void> => {
  const spec = { positions: all.slice(0, MOST) }
  try {
    await askIdService(site, { kind: 'FoundingPositions', path: 'foundingpositions', type: 'fg-founding+jwt', spec, patienceMs: PATIENCE_MS })
  } catch (error) {
    // It was handed over before: an answer that was lost, or a database that was put back.
    if (error instanceof IdServiceError && error.status === 409) return
    const gone = notThere(error)
    if (!gone) throw error
    await send(site, all.filter((_, at) => !gone.has(at)))
  }
}

/**
 * Hand over who holds what, once for a site: everybody here, by their account,
 * and everybody on the list who has yet to take their place, by the address
 * they are invited at. From then on there are only committees among what is
 * kept here. Somebody on that list without an address can't be told of: whoever
 * looks through it reads that.
 */
export const handOver = async (site: Site): Promise<HandedOver> => {
  const { tenant } = site
  if (await arePositionsKeptThere(tenant)) return 'kept'
  const tell = await tellingApart(site)
  if (!tell) return 'away'
  const database = await db()
  const [here, listed, since] = await Promise.all([
    database.select({ sub: members.sub, roles: members.roles }).from(members).where(eq(members.tenant, tenant)).orderBy(asc(members.sub)),
    database.select().from(roll).where(eq(roll.tenant, tenant)).orderBy(asc(roll.createdAt)),
    daysOf(tenant),
  ])
  const isHere = new Set(here.map(({ sub }) => sub))
  const all = [
    ...here.flatMap(({ sub, roles }): Founding[] => tell(roles).positions.map((position) => ({ account: sub, position, from: since(sub, roles.find((role) => nameOf(role) === nameOf(position.title)) ?? position.title) }))),
    ...listed.flatMap(({ claimedBy, email, roles }): Founding[] => (claimedBy ? (isHere.has(claimedBy) ? [] : [{ account: claimedBy }]) : email ? [{ email }] : []).flatMap((who) => tell(roles).positions.map((position) => ({ ...who, position, from: null })))),
  ]
  try {
    await send(site, all)
  } catch (error) {
    if (isOlder(error)) return 'older'
    console.error('[members] the id service did not take who holds which position', withoutValues(error))
    return 'away'
  }
  await database.transaction((tx) => nowThere(tx, tenant, tell))
  return 'kept'
}

/** They are the id service's now. What it was told is what it says, until it is asked. */
const nowThere = async (tx: Transaction, tenant: string, tell: ReturnType<typeof apart>): Promise<void> => {
  await oneAtATime(tx, tenant)
  const people = await tx.select().from(members).where(eq(members.tenant, tenant)).orderBy(asc(members.sub)).for('no key update')
  for (const before of people) {
    if (before.roles.length === 0) continue
    // What it has said by itself already stays: somebody was elected before any of this was handed over.
    const { positions, committees } = tell(besides(before.roles, before.positions))
    const held = [...before.positions, ...positions.map((position): HeldPosition => ({ ...position, from: null, until: null, meeting: null }))]
    const after = { ...before, roles: [...held.map(({ title }) => title), ...committees] }
    await tx.update(members).set({ positions: held, roles: after.roles }).where(and(eq(members.tenant, tenant), eq(members.sub, before.sub)))
    await keepChange(tx, 'id', after, before, {}, { isNews: false })
  }
  for (const { id, roles, email, claimedBy } of await tx.select().from(roll).where(eq(roll.tenant, tenant)).for('update')) {
    const { positions, committees } = tell(roles)
    if (positions.length > 0) await tx.update(roll).set({ roles: committees, positions: positions.map(({ title }): ListedPosition => ({ title, ...(email || claimedBy ? {} : { isUntold: true }) })) }).where(and(eq(roll.tenant, tenant), eq(roll.id, id)))
  }
  await tx.insert(positionSites).values({ tenant, handedOverAt: sql`now()` }).onConflictDoUpdate({ target: positionSites.tenant, set: { handedOverAt: sql`now()`, attempts: 0, nextAt: sql`now()` } })
}

const inSeconds = (seconds: number) => sql`clock_timestamp() + ${seconds} * interval '1 second'`

/** Take it on to ask about everybody on a site now, if it is time, and nobody has. How many times that came to nothing before. */
const take = async (tenant: string): Promise<number | undefined> => {
  const [taken] = await (await db())
    .insert(positionSites)
    .values({ tenant, nextAt: inSeconds(LEASE_S) })
    .onConflictDoUpdate({ target: positionSites.tenant, set: { nextAt: inSeconds(LEASE_S) }, setWhere: lte(positionSites.nextAt, sql`clock_timestamp()`) })
    .returning({ attempts: positionSites.attempts })
  return taken?.attempts
}

/** For this process alone: when each site was last looked at, and somebody asked about. */
const looked = new Map<string, number>()
const LOOK_AGAIN_MS = 30_000
const isTooSoon = (what: string): boolean => {
  const now = Date.now()
  if (now - (looked.get(what) ?? 0) < LOOK_AGAIN_MS) return true
  if (looked.size > 1000) looked.clear()
  looked.set(what, now)
  return false
}

/**
 * Behind whatever a member is doing: who holds what is handed over where that
 * was never done, and asked, of everybody where it is time, and of them alone
 * where they only just became a member. Nobody waits for it, and it never
 * throws.
 */
export const keepPositions = async (site: Site, member: { sub: string; positionsAt: Date | null }): Promise<void> => {
  const { tenant } = site
  try {
    if (!speaksForSite()) return
    const isNew = member.positionsAt === null
    if (isTooSoon(JSON.stringify([tenant, isNew ? member.sub : null]))) return
    const [organization] = await (await db()).select({ setUpAt: organizations.setUpAt }).from(organizations).where(eq(organizations.tenant, tenant))
    if (organization && organization.setUpAt === null) return
    const attempts = await take(tenant)
    if (attempts === undefined) {
      // Everybody is asked about soon, or was lately: whoever is new since then is not among them.
      if (isNew && (await positionSiteOf(tenant))?.attempts === 0) await askPositions(site, [member.sub])
      return
    }
    try {
      const became = await handOver(site)
      if (became !== 'away') await askPositions(site)
      if (became === 'away') throw new Error('Who holds what could not be handed over')
      await (await db()).update(positionSites).set({ askedAt: sql`now()`, nextAt: inSeconds(became === 'kept' ? EVERY_S : LONGEST_WAIT_S), attempts: 0 }).where(eq(positionSites.tenant, tenant))
    } catch (error) {
      const wait = isOlder(error) ? LONGEST_WAIT_S : Math.min(FIRST_WAIT_S * 2 ** attempts, LONGEST_WAIT_S)
      await (await db()).update(positionSites).set({ nextAt: inSeconds(wait), attempts: attempts + 1 }).where(eq(positionSites.tenant, tenant))
      if (!isOlder(error)) throw error
    }
  } catch (error) {
    if (!isOlder(error)) console.warn('[members] the id service could not be asked who holds which position', withoutValues(error))
  }
}

/** The id service says that somebody's positions are not what they were. Whoever is no member here is asked about as they become one. It throws where it can't be asked, so that it says so again. */
export const positionsChanged = async (site: Site, sub: string): Promise<void> => {
  const [member] = await (await db()).select({ sub: members.sub }).from(members).where(and(eq(members.tenant, site.tenant), eq(members.sub, sub)))
  if (member) await askPositions(site, [sub])
}
