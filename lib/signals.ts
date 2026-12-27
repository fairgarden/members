import { randomUUID } from 'node:crypto'
import { setTimeout as wait } from 'node:timers/promises'
import { and, eq, getTableColumns, lte, sql } from 'drizzle-orm'
import { revokeSessions } from '@fairgarden/policy/signals'
import { signingKey } from './client-keys.ts'
import { env } from './config.ts'
import { db, type Executor } from './db.ts'
import { withoutValues } from './log.ts'
import { procedureUrl } from './policy-deliveries.ts'
import { signals } from './schema.ts'
import type { Site } from './site.ts'

/**
 * Telling procedure that what somebody is to the organization has changed.
 * What they may do there is known from when they signed in, so they do that
 * again. Nothing is said of what they are now, nor kept here.
 *
 * It is written in the transaction in which that comes about, so there is the
 * one exactly where there is the other, and sent once whoever did it has their
 * answer: nobody waits for a service that is slow, and nothing they did fails
 * with one that is down. What was not taken is tried again as anybody comes
 * by, less and less often, and given up after three days: by then every
 * session from before is long over.
 */

/** How long procedure is asked to take something. */
export const GIVEN_UP_DAYS = 3
/** While one is being sent nobody else sends it: far longer than procedure is waited for. */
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

/** What somebody is to the organization is something else once this transaction is over: they sign in at procedure again. */
export const signsInAgain = async (tx: Executor, tenant: string, sub: string): Promise<void> => {
  const anew = { jti: randomUUID(), attempts: 0, nextAt: now, expiresAt: sql`clock_timestamp() + ${GIVEN_UP_DAYS} * interval '1 day'` }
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

/** A preview is not the site, and may share its database with it: what is done on one, the site tells of. One that migrates has a database of its own. */
const speaksForSite = (): boolean => env('VERCEL_ENV') !== 'preview' || env('FG_MIGRATE') === 'build'

/** Tell procedure what it has yet to be told, as far as it can be now. */
export const tellProcedure = async (site: Site): Promise<void> => {
  if (!speaksForSite()) return
  const { tenant } = site
  const database = await db()
  const procedure = procedureUrl(site)
  // Where there is none, nobody is signed in there.
  const gone = await database.delete(signals).where(and(eq(signals.tenant, tenant), procedure ? lte(signals.expiresAt, now) : undefined)).returning({ sub: signals.sub })
  if (!procedure) return
  if (gone.length > 0) console.warn(`[members] procedure took none of ${gone.length} events in ${GIVEN_UP_DAYS} days, and is not told of them any more`)
  for (;;) {
    const rows = await take(tenant)
    const key = rows.length > 0 ? await signingKey(tenant) : undefined
    const problems = await Promise.all(
      rows.map(async (row) => {
        try {
          await revokeSessions({ issuer: site.url, key: key!, to: procedure }, { issuer: site.issuer, sub: row.sub }, 'What they are to the organization has changed')
          await database.delete(signals).where(asSent(row))
          return undefined
        } catch (error) {
          await database.update(signals).set({ nextAt: inSeconds(waitAfter(row.attempts)) }).where(asSent(row))
          return row.attempts > 1 ? withoutValues(error).message : undefined
        }
      })
    )
    const problem = problems.find((one) => one !== undefined)
    if (problem) console.warn(`[members] procedure has not taken yet that somebody is to sign in again: ${problem}`)
    const next = await secondsUntilNext(tenant)
    if (next === null || next > RIGHT_AWAY_S) return
    // What somebody else is just writing to is not to be had yet.
    await wait(Math.max(0.2, next) * 1000)
  }
}

/** How often it is looked for what is left from before, for each tenant. */
const LOOK_AGAIN_MS = 15_000

/** Tell procedure as somebody comes by, once they have their answer: of what they brought about, and now and then of what is left from others. It never throws. */
export const tellAfter = async (site: Site): Promise<void> => {
  const { tenant } = site
  const at = Date.now()
  const { writtenAt, looked } = remembered
  if (at - writtenAt > LOOKED_FOR_MS && at - (looked.get(tenant) ?? 0) < LOOK_AGAIN_MS) return
  if (looked.size > 1000) looked.clear()
  looked.set(tenant, at)
  await tellProcedure(site).catch((error: unknown) => console.error('[members] procedure could not be told who is to sign in again', withoutValues(error)))
}
