import { and, eq, sql } from 'drizzle-orm'
import { newerClaims, type ClaimsChange, type ClaimValue, type LastTold } from '@fairgarden/policy/signals'
import { db, type Executor, type Transaction } from './db.ts'
import { calledBy } from './listing.ts'
import { renameMeetings } from './meetings.ts'
import type { Member } from './members.ts'
import { forgetSome, holding, isOver, OUTLASTED } from './revocations.ts'
import { applications, members, people, type Known } from './schema.ts'
import type { Session } from './session.ts'
import { textIn, type Claim, type Told } from './shared.ts'
import { keepUsername, takeRow } from './usernames.ts'

/**
 * What the id service says of somebody, and when it last said each: as they
 * sign in, and whenever it changes, which it tells at once. Either can be the
 * older of the two, so each goes through the same test, and changes what is
 * kept only where nothing as new is known.
 *
 * A member's row has what it says, for as long as they are one, and an
 * applicant's their name and address. Of anybody else it is in `people`,
 * where a session of theirs finds it, and gone once none can last that long.
 *
 * Loaded natively by the CLI as well, so it keeps to syntax Node can strip.
 */

/** What this service calls each claim. An address is one thing here, with whether it is proven to be theirs. */
const CALLED: Readonly<Record<string, Claim>> = {
  name: 'name',
  nickname: 'nickname',
  preferred_username: 'username',
  locale: 'locale',
  email: 'email',
  email_verified: 'email',
  email_shown: 'shownEmail',
  phone_number_shown: 'shownPhone',
}

const entriesOf = (known: Known) => Object.entries(known) as [Claim, NonNullable<Known[Claim]>][]

/** All of it as said at one moment. */
const saidAt = (told: Told, at: number): Known => Object.fromEntries(Object.entries(told).flatMap(([claim, is]) => (is === undefined ? [] : [[claim, { at, is }]])))

/** Of what was said and what is known, whichever is from later: and what is known, where that is the same moment. */
const latest = (said: Known, known: Known): Known => ({ ...said, ...Object.fromEntries(entriesOf(known).filter(([claim, { at }]) => at >= (said[claim]?.at ?? 0))) })

/** What is known of somebody, with what a member's own row has of it. */
const withValues = (known: Known, member: Member | null | undefined): Known =>
  Object.fromEntries(entriesOf(known).flatMap(([claim, one]) => ('is' in one ? [[claim, one]] : member ? [[claim, { ...one, is: member[claim] }]] : [])))

const lastTold =
  (known: Known): LastTold =>
  (claim) => {
    const at = known[CALLED[claim] ?? (claim as Claim)]?.at
    return at === undefined ? undefined : new Date(at)
  }

/** Whether they took back every name, and the one they had stays until there is another: a new address is of that other one, which is not here yet. */
const isFromBefore = ({ name, nickname }: Known): boolean => name?.is === null && !nickname?.is

interface Somebody {
  member?: Member
  isApplicant: boolean
  /** Whether anything is kept of when they were told of. */
  isKnown: boolean
  told: Known
}

/** What is kept of when somebody was told of, and what. */
const knownOf = async (executor: Executor, tenant: string, sub: string): Promise<Pick<Somebody, 'isKnown' | 'told'>> => {
  const [person] = await executor.select({ told: people.told }).from(people).where(and(eq(people.tenant, tenant), eq(people.sub, sub)))
  return { isKnown: person !== undefined, told: person?.told ?? {} }
}

/** Somebody as they are here, in a transaction that has them to itself: with a username where they may be about to get it. */
const readIn = async (tx: Transaction, tenant: string, sub: string, username?: string | null): Promise<Somebody> => {
  const member = await takeRow(tx, tenant, sub, username)
  const [application] = member ? [] : await tx.select({ sub: applications.sub }).from(applications).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub))).for('update')
  return { member, isApplicant: application !== undefined, ...(await knownOf(tx, tenant, sub)) }
}

/**
 * Keep what is newer of somebody, wherever it is kept, in a transaction that
 * has them to itself. Null takes away what they let the others see, and
 * nothing else that a member has:
 *
 * - Everybody is in the list, so the name they went by stays until there is
 *   another. No name that they prefer is one, where the id service says with
 *   it what they go by instead.
 * - An address on a name tag, once printed, leads to them. Anybody can ask what
 *   name it has, so it has none where that would be one they did not choose, or
 *   one from before that address.
 * - An address to write to is the last they shared, for whoever lets people in.
 *
 * Whether a name stays is decided by when each was said, never by which of
 * them came just now.
 */
const keep = async (tx: Transaction, tenant: string, sub: string, { member, isApplicant, told }: Somebody, newer: Known): Promise<void> => {
  if (Object.keys(newer).length === 0) return
  // As it is now, whichever part of it is newer: a name can come long after the preferred one it takes the place of was taken back.
  const all = withValues({ ...told, ...newer }, member)
  const is = (claim: Claim) => all[claim]?.is || null
  const goesByAnother = all.nickname?.is === null && is('name') !== null && all.name!.at >= all.nickname.at
  const goesBy = { name: is('name') ?? member?.name ?? null, nickname: is('nickname') ?? (goesByAnother ? null : (member?.nickname ?? null)) }
  // The name they go by now they never chose, nor said yes to an address with: it is said to nobody by the one they had, which still leads to them.
  const isUnasked = goesBy.nickname === null && is('name') !== null && all.username?.is === null
  const { username } = newer
  const kept = {
    ...(goesBy.name ? { name: goesBy.name } : {}),
    ...(is('email') ? { email: is('email')! } : {}),
    // It said that they have no username: it may never have heard that they are joining, and is told again.
    ...(username?.is === null ? { toldIdAt: null } : {}),
  }
  if (member) {
    const { shownEmail, shownPhone } = member
    const locale = all.locale ? is('locale') : member.locale
    const shown = { shownEmail: all.shownEmail ? is('shownEmail') : shownEmail, shownPhone: all.shownPhone ? is('shownPhone') : shownPhone }
    await tx.update(members).set({ ...kept, ...shown, locale, nickname: goesBy.nickname, ...(isUnasked ? { username: null } : {}), updatedAt: sql`now()` }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    if (username?.is) await keepUsername(tenant, sub, username.is, tx, { isTold: !isFromBefore(all) })
  } else if (isApplicant && Object.keys(kept).length > 0) {
    await tx.update(applications).set(kept).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub)))
  }
  // Of somebody who is no member, nothing may be known here of what they go by.
  if (calledBy(goesBy) !== null || (!member && all.name)) await renameMeetings(tenant, sub, goesBy, tx)
}

/** Keep when somebody was told of, and what, where no row of their own has it. Last in its transaction: see `forgetSome`. */
const keepWhen = async (tx: Transaction, tenant: string, sub: string, { member, told }: Somebody, newer: Known): Promise<void> => {
  const all = Object.fromEntries(entriesOf({ ...told, ...newer }).map(([claim, { at, is }]) => [claim, is === undefined || (member && is) ? { at } : { at, is }]))
  const set = { told: all, forgetAt: member ? null : OUTLASTED }
  await tx.insert(people).values({ tenant, sub, ...set }).onConflictDoUpdate({ target: [people.tenant, people.sub], set })
  if (!member) await forgetSome(tx, tenant)
}

/** What a session has of all that. */
type InSession = Pick<Session, 'email' | 'emailVerified' | 'name' | 'nickname' | 'username' | 'locale' | 'shownEmail' | 'shownPhone'>

const saidIn = ({ email, name, nickname, username, locale, shownEmail, shownPhone, toldAt = 0 }: Partial<InSession> & Pick<Session, 'toldAt'>): Known =>
  saidAt({ name, nickname, username, locale, shownEmail, shownPhone, email: email === null ? false : email }, toldAt)

const inSession = (known: Known): InSession => {
  const value = (claim: Exclude<Claim, 'email'>) => (known[claim] ? known[claim].is || null : undefined)
  const email = known.email?.is ?? undefined
  return {
    ...(email === undefined ? {} : { email: email || null }),
    emailVerified: Boolean(email),
    name: value('name') ?? null,
    nickname: value('nickname'),
    username: value('username'),
    locale: value('locale'),
    shownEmail: value('shownEmail'),
    shownPhone: value('shownPhone'),
  }
}

/** Who came back from the id service, and by which of its ID tokens. */
export type Came = Pick<Session, 'sub' | 'sid'> & { toldAt: number }

/**
 * Take what an ID token tells: only what nothing as new is known of, which is
 * the test an event goes through as well. Undefined, and nothing is taken,
 * where the session it would begin is over already. Else whether they are a
 * member, and what to have in their session. Signing in makes nobody a member;
 * joining does, when the policy admits them. Of somebody who is neither a
 * member nor asks to be, nothing is kept that their session does not have.
 */
export const rememberSignIn = async (tenant: string, { sub, sid, toldAt }: Came, told: Told): Promise<{ isMember: boolean; has: InSession } | undefined> =>
  holding(tenant, sub, async (tx) => {
    const { rows } = await tx.execute<{ over: boolean }>(sql`select ${isOver(tenant, { sub, sid, toldAt })} as over`)
    if (rows[0].over) return undefined
    const somebody = await readIn(tx, tenant, sub, told.username)
    const { member, isApplicant, isKnown } = somebody
    const said = saidAt(told, toldAt)
    const test = newerClaims(Object.fromEntries(entriesOf(said).map(([claim, { is = null }]) => [claim, is])), new Date(toldAt), lastTold(somebody.told))
    const newer: Known = Object.fromEntries(entriesOf(said).filter(([claim]) => claim in test))
    await keep(tx, tenant, sub, somebody, newer)
    // They are here: what they asked is not forgotten for as long again.
    if (isApplicant) await tx.update(applications).set({ updatedAt: sql`now()` }).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub)))
    if (member || isApplicant || isKnown) await keepWhen(tx, tenant, sub, somebody, newer)
    return { isMember: member !== undefined, has: inSession(latest(said, withValues(somebody.told, member))) }
  })

/** Take what the id service says that somebody lets this service know now, as an event has it. */
export const changeClaims = async (tenant: string, { sub, at, newerThan }: ClaimsChange): Promise<void> =>
  holding(tenant, sub, async (tx) => {
    const { told } = await knownOf(tx, tenant, sub)
    const { name, nickname, preferred_username: username, locale, email, email_verified: verified, email_shown: shownEmail, phone_number_shown: shownPhone } = newerThan(lastTold(told))
    const text = (value: ClaimValue | undefined) => (value === undefined ? undefined : (textIn(value) ?? null))
    const newer = saidAt(
      {
        name: text(name),
        nickname: text(nickname),
        username: text(username),
        locale: text(locale),
        shownEmail: text(shownEmail),
        shownPhone: text(shownPhone),
        // Only ever one it says they have proven is theirs. That one is, and not which, is nothing to go by.
        email: email === undefined && verified !== false ? undefined : verified === true ? text(email) : verified === false || email !== null ? false : null,
      },
      at.getTime()
    )
    // It says nothing that this service keeps.
    if (Object.keys(newer).length === 0) return
    const somebody = await readIn(tx, tenant, sub, text(username))
    await keep(tx, tenant, sub, somebody, newer)
    await keepWhen(tx, tenant, sub, somebody, newer)
  })

/**
 * Somebody has a row of their own from now on, as an applicant or a member,
 * written with what their session said, or with what was kept as they asked.
 * What the id service said since goes in as well, whichever of the two came
 * first: in the transaction that wrote it, which has them to itself.
 */
export const settle = async (tx: Transaction, tenant: string, sub: string, said: Partial<InSession> & Pick<Session, 'toldAt'>): Promise<void> => {
  const somebody = await readIn(tx, tenant, sub)
  const now = latest(saidIn(said), withValues(somebody.told, undefined))
  if (Object.keys(now).length === 0) return
  await keep(tx, tenant, sub, { ...somebody, told: {} }, now)
  await keepWhen(tx, tenant, sub, somebody, now)
}

/** Somebody is no member any more, as if they had never been one: what their row had of what the id service said is kept as it is of anybody else. In the transaction that takes their row, which has them to itself. */
export const asNoMember = async (tx: Transaction, tenant: string, member: Member): Promise<void> => {
  const { told } = await knownOf(tx, tenant, member.sub)
  await tx.update(people).set({ told: withValues(told, member), forgetAt: OUTLASTED }).where(and(eq(people.tenant, tenant), eq(people.sub, member.sub)))
}

/** What somebody's session has, with what was said since: for a transaction that has them to itself. */
export const newest = async (tx: Transaction, tenant: string, sub: string, session: Partial<InSession> & Pick<Session, 'toldAt'>): Promise<InSession> => {
  const { member, told } = await readIn(tx, tenant, sub)
  return inSession(latest(saidIn(session), withValues(told, member)))
}

/** The address of somebody who asked to join, as a session of theirs has it now: as they asked with it, which they had proven, unless something else was said since. */
export const addressNow = async (tenant: string, { sub, email }: Pick<typeof applications.$inferSelect, 'sub' | 'email'>, within?: Executor): Promise<Pick<InSession, 'email' | 'emailVerified'>> => {
  const { told } = await knownOf(within ?? (await db()), tenant, sub)
  const now = inSession({ email: told.email ?? { at: 0, is: email } })
  return { email: now.email, emailVerified: now.emailVerified }
}

/** The language somebody reads, a member or not: undefined where nobody said. */
export const localeOf = async (tenant: string, sub: string): Promise<string | undefined> => {
  const database = await db()
  const [member] = await database.select({ locale: members.locale }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  return member?.locale ?? ((await knownOf(database, tenant, sub)).told.locale?.is || undefined)
}

/** Keep the username that the id service answered with, unless it said one by itself since it was asked: for a transaction that has them to itself. */
export const keepAnswered = async (tx: Transaction, tenant: string, member: Member, username: string, before: number | undefined): Promise<void> => {
  const { told } = await knownOf(tx, tenant, member.sub)
  if (told.username?.at === before) await keepUsername(tenant, member.sub, username, tx, { isTold: !isFromBefore(withValues(told, member)) })
}

/** When this service was last told of somebody's username, which is nobody's but the id service's to say. */
export const usernameToldAt = async (executor: Executor, tenant: string, sub: string): Promise<number | undefined> => (await knownOf(executor, tenant, sub)).told.username?.at

/**
 * A session as things are now: nothing where it is over; and else what the
 * id service has said since it began in place of what the session has, with the
 * member it is of, where it is of one. In one read, since every page asks.
 */
export const asOfNow = async (session: Session, within?: Executor): Promise<{ session: Session; member?: Member } | undefined> => {
  const { tenant, sub } = session
  const [{ over, told, member }] = await (within ?? (await db()))
    .select({ over: isOver(tenant, session), told: people.told, member: members })
    .from(sql`(select 1) as one`)
    .leftJoin(people, and(eq(people.tenant, tenant), eq(people.sub, sub)))
    .leftJoin(members, and(eq(members.tenant, tenant), eq(members.sub, sub)))
  if (over) return undefined
  const { email: _then, ...rest } = session
  return { session: { ...rest, ...inSession(latest(saidIn(session), withValues(told ?? {}, member))) }, ...(member ? { member } : {}) }
}
