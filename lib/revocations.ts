import { and, eq, gt, or, sql, type SQL } from 'drizzle-orm'
import { oneAtATime } from './changes.ts'
import { db, type Executor, type Transaction } from './db.ts'
import { applications, members, people, revocations } from './schema.ts'
import type { Session } from './session.ts'

/**
 * What is over before its time: the one list that every request with a
 * session is checked against (`knownSession`), and every sign-in before it
 * begins one (`rememberSignIn`).
 *
 * What ends every session of somebody has a moment, by the id service's
 * clock: the one that the `iat` of an ID token is by, and never compared with
 * this service's own, but for what is ahead of that by more than a minute:
 * nobody comes in with it (`auth.ts`), and nothing is heard by it.
 *
 * And who waits for whom, so that no two transactions ever wait for each
 * other. Whatever takes more than one row of somebody's, in any table:
 *
 * 1. has their lock first (`holding`, or `hold` in one that is there already),
 *    before any row of theirs. With it, theirs can be taken in any order. It
 *    is the lock of one person, and nobody who has one asks for another's: but
 *    for what a meeting decided, which can turn out to be about somebody else,
 *    and has both before any row, one such at a time (`meeting-results.ts`).
 *    Whatever makes somebody a member, or changes what one is, has the site's
 *    lock before that (`oneAtATime`), as what a meeting decided of them can be
 *    told in the same moment (`holdingToSeat`);
 * 2. takes the organization's own row before those of its list, and those
 *    before its advisors';
 * 3. takes the rows of several members by their `sub`, one after the other,
 *    and before what hangs on them: that of whoever had a username that
 *    somebody has now as well (`takeRow`);
 * 4. forgets what is over last (`forgetSome`).
 *
 * What takes one row alone, or one member's and then only what hangs on it,
 * as their dues, does without the lock.
 *
 * Loaded natively by the CLI as well, so it keeps to syntax Node can strip.
 */

export type RevocationKind =
  /** One session, by its `jti`: they signed out of it here. */
  | 'session'
  /** Every session from one sign-in at the id service, by its `sid`: it ended there. */
  | 'sign-in'
  /** Every session of somebody by an ID token from before a moment: the id service ended all there were. */
  | 'told'

/** For how long a session is good. */
export const SESSION_HOURS = 12
/** Until when something about a session matters: as long as one can last, and an hour more, since clocks differ. */
export const OUTLASTED = sql`now() + ${`${SESSION_HOURS + 1} hours`}::interval`
/** How many rows that no longer matter go as another comes: more than come, and few enough that nobody waits for it. */
const AT_ONCE = 20

/**
 * One transaction that has somebody to itself, for whatever says that something
 * of theirs is over or has changed, for whatever begins a session, and for
 * whatever first gives them a row of their own: either finds what the other
 * did. It is a lock by their name, and not on their row, since there is none
 * of somebody who is only just coming in. It comes before any row: see above.
 */
export const holding = async <Result>(tenant: string, sub: string, work: (tx: Transaction) => Promise<Result>): Promise<Result> =>
  (await db()).transaction(async (tx) => {
    await hold(tx, tenant, sub)
    return work(tx)
  })

/** The same for whatever makes somebody a member: nobody else changes who is what on the site meanwhile. */
export const holdingToSeat = async <Result>(tenant: string, sub: string, work: (tx: Transaction) => Promise<Result>): Promise<Result> =>
  (await db()).transaction(async (tx) => {
    await oneAtATime(tx, tenant)
    await hold(tx, tenant, sub)
    return work(tx)
  })

/** What `holding` has, for a transaction that is there already. */
export const hold = async (tx: Executor, tenant: string, sub: string): Promise<void> => {
  await tx.execute(sql`select pg_advisory_xact_lock(hashtextextended(${`members:person:${tenant}:${sub}`}, 0))`)
}

/** Whether anything on the list is about a session. One of the release before has no `jti`, `sid` or `toldAt`, and is over by whatever is about the person. */
export const isOver = (tenant: string, { sub, jti, sid, toldAt = 0 }: Pick<Session, 'sub' | 'jti' | 'sid' | 'toldAt'>): SQL<boolean> => {
  const listed = (kind: RevocationKind, id: string, from?: number) =>
    and(eq(revocations.kind, kind), eq(revocations.id, id), from === undefined ? undefined : gt(revocations.before, new Date(from)))
  const about = or(jti ? listed('session', jti) : undefined, sid ? listed('sign-in', sid) : undefined, listed('told', sub, toldAt))
  return sql<boolean>`exists (select 1 from ${revocations} where ${and(eq(revocations.tenant, tenant), about)})`
}

/** Put something on the list. What is there already stays for longer, and with the later of the two moments: the older can come after the newer. */
export const revoke = async (executor: Executor, tenant: string, kind: RevocationKind, id: string, before: Date | null = null): Promise<void> => {
  await executor
    .insert(revocations)
    .values({ tenant, kind, id, before, until: OUTLASTED })
    .onConflictDoUpdate({
      target: [revocations.tenant, revocations.kind, revocations.id],
      set: { before: sql`greatest(${revocations.before}, excluded.before)`, until: sql`excluded.until` },
    })
  await forgetSome(executor, tenant)
}

/**
 * Take out a few rows that no longer matter, the oldest first, and none that
 * somebody else is at. The last thing in its transaction: it has other
 * people's rows until that is over, and two that each went on to a row of the
 * other's would wait for one another.
 *
 * Never what is known of a member, whatever its row says: the release before
 * knows nothing of `forgetAt`, and where it is put back it leaves that on
 * somebody it makes one. Nor of somebody who asks to join, for as long as
 * they do: whoever lets them in goes by whether their address is still proven.
 */
export const forgetSome = async (executor: Executor, tenant: string): Promise<void> => forget(executor, (table) => eq(table.tenant, tenant), AT_ONCE)

/** All of it, of every tenant: once a day, for a site where nothing comes that would take it out. */
export const forgetOver = async (executor: Executor): Promise<void> => forget(executor)

const forget = async (executor: Executor, whose?: (table: typeof revocations | typeof people) => SQL, most?: number): Promise<void> => {
  const [nobody, asks] = [members, applications].map((table) => sql`not exists (select 1 from ${table} where ${table.tenant} = ${people.tenant} and ${table.sub} = ${people.sub})`)
  for (const [table, until, only] of [[revocations, revocations.until, undefined], [people, people.forgetAt, and(nobody, asks)]] as const) {
    const isOne = and(whose?.(table), sql`${until} < now()`, only)
    await executor.execute(sql`delete from ${table} where ctid = any(array(select ctid from ${table} where ${isOne} order by ${until} limit ${most ?? null} for update skip locked))`)
  }
}
