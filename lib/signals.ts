import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { and, eq, getTableColumns, lte, sql } from 'drizzle-orm'
import { revokeSessions } from '@fairgarden/policy/signals'
import { signingKey } from './client-keys.ts'
import { speaksForSite } from './config.ts'
import { db, type Executor } from './db.ts'
import { withoutValues } from './log.ts'
import { signals } from './schema.ts'
import { servicesOf, type Service } from './services.ts'
import type { Site } from './site.ts'

/**
 * Telling the services that go by it that what somebody is to the organization
 * has changed: that they joined, that their membership is on hold, or which
 * committees they are on. What they may do there is known from when they
 * signed in, so they do that again. Nothing is said of what they are now, nor
 * kept here. That they hold other positions the id service tells by itself.
 *
 * It is written in the transaction in which that comes about, so there is the
 * one exactly where there is the other, and sent once whoever did it has their
 * answer: nobody waits for a service that is slow, and nothing they did fails
 * with one that is down. What was not taken is tried again as anybody comes
 * by, less and less often, and given up after three days: by then every
 * session from before is long over.
 */

/** The services that somebody signs in to with what they are here, by what the id service calls them. */
const GO_BY_IT: readonly string[] = ['procedure', 'meetings', 'delivery']

/** How long a service is asked to take something. */
export const GIVEN_UP_DAYS = 3
/** While one is being sent nobody else sends it: far longer than any service is waited for. */
const LEASE_S = 90
const MOST_AT_ONCE = 10
/** Tried again right away, once, in case it was only a moment; then after this, and twice as long each time. */
const RIGHT_AWAY_S = 2
const FIRST_WAIT_S = 30
const LONGEST_WAIT_S = 60 * 60
const waitAfter = (attempts: number) => (attempts === 1 ? RIGHT_AWAY_S : Math.min(FIRST_WAIT_S * 2 ** (attempts - 2), LONGEST_WAIT_S))

type Row = typeof signals.$inferSelect

const now = sql`clock_timestamp()`
const inSeconds = (seconds: number) => sql`clock_timestamp() + ${seconds} * interval '1 second'`

/** What this process remembers of it, once for all: a build has this module more than once, in its pages and in its routes. */
interface Remembered {
  /** When something was last written. Whoever did may not be done yet as somebody else looks, so it is looked for a while longer. */
  writtenAt: number
  /** When it was last looked for what is left from before, by the tenant. */
  looked: Map<string, number>
}
const KEY = Symbol.for('@fairgarden/members/signals')
const remembered = ((globalThis as Record<symbol, Remembered | undefined>)[KEY] ??= { writtenAt: -Infinity, looked: new Map() })
const LOOKED_FOR_MS = 30_000

/** What somebody is to the organization is something else once this transaction is over: they sign in at the other services again. */
export const signsInAgain = async (tx: Executor, tenant: string, sub: string): Promise<void> => {
  const anew = { jti: randomUUID(), taken: [], attempts: 0, nextAt: now, expiresAt: sql`clock_timestamp() + ${GIVEN_UP_DAYS} * interval '1 day'` }
  await tx.insert(signals).values({ tenant, sub, ...anew }).onConflictDoUpdate({ target: [signals.tenant, signals.sub], set: anew })
  remembered.writtenAt = Date.now()
}

/** This very row, as it was sent: another has its place once more was written to it. */
const asSent = ({ tenant, sub, jti }: Row) => and(eq(signals.tenant, tenant), eq(signals.sub, sub), eq(signals.jti, jti))

/** Take on what is to be sent now, if nobody has. */
const take = async (tenant: string): Promise<Row[]> => {
  const database = await db()
  const due = database
    .$with('due')
    .as(database.select({ sub: signals.sub }).from(signals).where(and(eq(signals.tenant, tenant), lte(signals.nextAt, now))).orderBy(signals.nextAt).limit(MOST_AT_ONCE).for('update', { skipLocked: true }))
  return database
    .with(due)
    .update(signals)
    .set({ attempts: sql`${signals.attempts} + 1`, nextAt: inSeconds(LEASE_S) })
    .from(due)
    .where(and(eq(signals.tenant, tenant), eq(signals.sub, due.sub)))
    .returning(getTableColumns(signals))
}

/** How long until there is something to send. */
const secondsUntilNext = async (tenant: string): Promise<number | null> => {
  const [{ seconds }] = await (await db()).select({ seconds: sql<number | null>`extract(epoch from min(${signals.nextAt}) - ${now})::float8` }).from(signals).where(eq(signals.tenant, tenant))
  return seconds
}

/** Tell one service of somebody: whether it took that, or what kept it from it. */
const tell = async (site: Site, { url }: Service, sub: string, key: Awaited<ReturnType<typeof signingKey>>): Promise<Error | undefined> => {
  try {
    await revokeSessions({ issuer: site.url, key, to: url }, { issuer: site.issuer, sub }, 'What they are to the organization has changed')
    return undefined
  } catch (error) {
    return withoutValues(error)
  }
}

/** Tell the other services what each has yet to be told, as far as that can be now. */
export const tellServices = async (site: Site): Promise<void> => {
  if (!speaksForSite()) return
  const { tenant } = site
  const database = await db()
  const services = servicesOf(site).filter(({ name }) => GO_BY_IT.includes(name))
  // Where there is none, nobody is signed in there.
  const gone = await database.delete(signals).where(and(eq(signals.tenant, tenant), services.length > 0 ? lte(signals.expiresAt, now) : undefined)).returning({ sub: signals.sub })
  if (services.length === 0) return
  if (gone.length > 0) console.warn(`[members] ${gone.length} events were not taken by every service in ${GIVEN_UP_DAYS} days, and are not told any more`)
  for (;;) {
    const rows = await take(tenant)
    const key = rows.length > 0 ? await signingKey(tenant) : undefined
    const problems = await Promise.all(
      rows.map(async (row): Promise<string | undefined> => {
        const left = services.filter(({ name }) => !row.taken.includes(name))
        const became = await Promise.all(left.map(async (service) => ({ service, problem: await tell(site, service, row.sub, key!) })))
        const [trouble] = became.filter(({ problem }) => problem)
        if (!trouble) {
          await database.delete(signals).where(asSent(row))
          return undefined
        }
        const taken = [...row.taken, ...became.flatMap(({ service, problem }) => (problem ? [] : [service.name]))]
        await database.update(signals).set({ taken, nextAt: inSeconds(waitAfter(row.attempts)) }).where(asSent(row))
        return row.attempts > 1 ? `${trouble.service.name}: ${trouble.problem!.message}` : undefined
      })
    )
    const problem = problems.find((one) => one !== undefined)
    if (problem) console.warn(`[members] a service has not taken yet that somebody is to sign in again: ${problem}`)
    const next = await secondsUntilNext(tenant)
    if (next === null || next > RIGHT_AWAY_S) return
    // What somebody else is just writing to is not to be had yet.
    await wait(Math.max(0.2, next) * 1000)
  }
}

/** How often it is looked for what is left from before, for each tenant. */
const LOOK_AGAIN_MS = 15_000

/** Tell the other services as somebody comes by, once they have their answer: of what they brought about, and now and then of what is left from others. It never throws. */
export const tellAfter = async (site: Site): Promise<void> => {
  const { tenant } = site
  const at = Date.now()
  const { writtenAt, looked } = remembered
  if (at - writtenAt > LOOKED_FOR_MS && at - (looked.get(tenant) ?? 0) < LOOK_AGAIN_MS) return
  if (looked.size > 1000) looked.clear()
  looked.set(tenant, at)
  await tellServices(site).catch((error: unknown) => console.error('[members] the other services could not be told who is to sign in again', withoutValues(error)))
}
