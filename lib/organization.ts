import { and, asc, eq, isNull, ne, sql } from 'drizzle-orm'
import { makeAdvisor, noLongerAdvises } from './advisors.ts'
import { keepChange } from './changes.ts'
import { takeMembers } from './committee-results.ts'
import { db, type Executor, type Transaction } from './db.ts'
import { sendInvitation } from './invitations.ts'
import type { Person } from './member-list.ts'
import { keepWithMember } from './meetings.ts'
import type { Member } from './members.ts'
import { newest, settle } from './people.ts'
import { askAtOnce, handOver, wordsOfListed } from './positions.ts'
import { holdingToSeat } from './revocations.ts'
import { advisors, applications, members, organizations, roll, type ListedPosition } from './schema.ts'
import { nameOf } from './seats.ts'
import type { Session } from './session.ts'
import type { Shared } from './shared.ts'
import { signsInAgain } from './signals.ts'
import type { Site } from './site.ts'

/**
 * Setting an organization up. Whoever opened its site, which the id service
 * says, puts down who its members are: everyone who is one already, or those
 * its founding agreement names. They are invited once its documents are in
 * force, and until then nobody can join. Each is a member as soon as they
 * sign in with the address they were invited at. Whoever sets it up is one of
 * them, or does it for a group they are not in and is its advisor after.
 */

export type Organization = typeof organizations.$inferSelect
export type Listed = typeof roll.$inferSelect

export const organizationOf = async (tenant: string, executor?: Executor): Promise<Organization | undefined> => {
  const [found] = await (executor ?? (await db())).select().from(organizations).where(eq(organizations.tenant, tenant))
  return found
}

/** Whether nobody can join it yet. */
export const isBeingSetUp = (organization: Organization | undefined): organization is Organization => organization !== undefined && organization.setUpAt === null

export const setsUp = (organization: Organization | undefined, sub: string): boolean => isBeingSetUp(organization) && organization.organizer === sub

/**
 * The id service says that somebody opened the site, and that nobody else has
 * an account there. Where it was somebody else before, the id service has
 * started again, and none of the accounts it had is anyone's now.
 */
export const openOrganization = async (tenant: string, sub: string): Promise<void> => {
  await (await db()).transaction(async (tx) => {
    const [opened] = await tx
      .insert(organizations)
      .values({ tenant, organizer: sub })
      .onConflictDoUpdate({ target: organizations.tenant, set: { organizer: sub, kind: null, advises: false, setUpAt: null }, setWhere: ne(organizations.organizer, sub) })
      .returning()
    if (!opened) return
    await tx.update(roll).set({ claimedBy: null, invitedAt: null }).where(eq(roll.tenant, tenant))
    await tx.delete(advisors).where(eq(advisors.tenant, tenant))
  })
}

/** Everyone on the list, by name. */
export const rollOf = async (tenant: string): Promise<Listed[]> =>
  (await db()).select().from(roll).where(eq(roll.tenant, tenant)).orderBy(asc(sql`lower(${roll.name})`), asc(roll.createdAt))

/** Those on the list who are not members here yet. */
export const notHereYet = async (tenant: string): Promise<Listed[]> => (await rollOf(tenant)).filter(({ claimedBy }) => claimedBy === null)

/** Those on the list who are members here by now, each with the positions that the id service could not be told of, and that nobody has given them there yet. */
export const yetToGive = async (tenant: string): Promise<{ id: string; name: string; positions: string[] }[]> => {
  const here = await (await db())
    .select({ id: roll.id, name: roll.name, positions: roll.positions, roles: members.roles })
    .from(roll)
    .innerJoin(members, and(eq(members.tenant, roll.tenant), eq(members.sub, roll.claimedBy)))
    .where(eq(roll.tenant, tenant))
    .orderBy(asc(sql`lower(${roll.name})`), asc(roll.createdAt))
  return here
    .map(({ positions, roles, ...person }) => ({ ...person, positions: positions.flatMap(({ title, isUntold }) => (isUntold && !roles.some((role) => nameOf(role) === nameOf(title)) ? [title] : [])) }))
    .filter(({ positions }) => positions.length > 0)
}

const one = (tenant: string, id: string) => and(eq(roll.tenant, tenant), eq(roll.id, id))

export const findListed = async (tenant: string, id: string): Promise<Listed | undefined> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined
  const [found] = await (await db()).select().from(roll).where(one(tenant, id))
  return found
}

/**
 * Say whether it has members already, and whether whoever sets it up is one of
 * them: then they are on the list from the start, and otherwise never.
 */
export const sayKind = async (
  tenant: string,
  { sub, name, email }: Pick<Session, 'sub' | 'name' | 'email'>,
  { kind, advises }: { kind: 'existing' | 'new'; advises: boolean }
): Promise<void> => {
  await (await db()).transaction(async (tx) => {
    const [said] = await tx.update(organizations).set({ kind, advises }).where(and(eq(organizations.tenant, tenant), isNull(organizations.setUpAt))).returning()
    if (!said) return
    if (advises) {
      await tx.delete(roll).where(and(eq(roll.tenant, tenant), eq(roll.claimedBy, sub)))
      return
    }
    const [theirs] = await tx.select({ id: roll.id }).from(roll).where(and(eq(roll.tenant, tenant), eq(roll.claimedBy, sub)))
    if (theirs) return
    const address = email?.toLowerCase() ?? null
    // On it by their address, where the id service has started again.
    const [known] = address ? await tx.update(roll).set({ claimedBy: sub }).where(and(eq(roll.tenant, tenant), eq(roll.email, address))).returning() : []
    if (!known) await tx.insert(roll).values({ tenant, name: name ?? address ?? '', email: address, claimedBy: sub })
  })
}

/** Whoever sets it up has proven an address is theirs since they were put on the list, which is where they are invited. */
export const nowVerified = async (tenant: string, { sub, email, emailVerified }: Pick<Session, 'sub' | 'email' | 'emailVerified'>): Promise<void> => {
  if (!email || !emailVerified) return
  const address = email.toLowerCase()
  await (await db())
    .update(roll)
    .set({ email: address })
    .where(and(eq(roll.tenant, tenant), eq(roll.claimedBy, sub), isNull(roll.email), sql`not exists (select 1 from ${roll} other where other.tenant = ${tenant} and other.email = ${address})`))
}

const MOST_LISTED = 2000

/** Somebody as they are put on the list. `positions` are those of their roles that the id service was not told of any more: see `listing`. */
export type PutDown = Person & { positions?: ListedPosition[] }

const alike = (name: string) => name.normalize('NFKD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim()

/**
 * Put people on the list: how many are new to it, and who is on it without the
 * address that was given, because it is somebody else's. Somebody on it
 * already, by their address, or by their name where they have none, has what
 * is missing filled in.
 */
export const putDown = async (tenant: string, people: readonly PutDown[]): Promise<{ added: number; shared: string[] }> =>
  (await db()).transaction(async (tx) => {
    // One list at a time, or two would add the same person.
    await tx.select().from(organizations).where(eq(organizations.tenant, tenant)).for('update')
    const listed = await tx.select().from(roll).where(eq(roll.tenant, tenant))
    const shared: string[] = []
    let added = 0
    for (const { name, email, roles, positions = [], since } of people) {
      const byAddress = email ? listed.find((other) => other.email === email) : undefined
      const same = byAddress ? (alike(byAddress.name) === alike(name) || byAddress.name === byAddress.email ? byAddress : undefined) : listed.find((other) => alike(other.name) === alike(name) && (!other.email || !email))
      if (same) {
        const hasRoles = wordsOfListed(same).length > 0
        const filled = { name, email: same.email ?? email, ...(hasRoles ? {} : { roles, positions }), since: same.since ?? since }
        await tx.update(roll).set(filled).where(one(tenant, same.id))
        Object.assign(same, filled)
        continue
      }
      if (listed.length >= MOST_LISTED) break
      if (byAddress) shared.push(name)
      const [made] = await tx.insert(roll).values({ tenant, name, email: byAddress ? null : email, roles, positions, since }).returning()
      listed.push(made)
      added += 1
    }
    return { added, shared }
  })

/** Whoever is not on the list by their name, of those the founding agreement names. */
export const missingFrom = <T extends Pick<Person, 'name'>>(listed: readonly Pick<Listed, 'name'>[], people: readonly T[]): T[] =>
  people.filter(({ name }) => !listed.some((one) => alike(one.name) === alike(name)))

export type Correction = PutDown & { status: Listed['status'] }

/**
 * Correct what is said of somebody. False where the address is somebody
 * else's. With another one, they are invited again. What they are to the
 * organization is for whoever sets it up to say, and only until it is: from
 * then on it is their name and address alone, or anybody who may let people
 * in could give somebody an office.
 */
export const correct = async (tenant: string, id: string, said: Correction): Promise<boolean> =>
  (await db()).transaction(async (tx) => {
    const [before] = await tx.select().from(roll).where(one(tenant, id)).for('update')
    if (!before) return true
    if (said.email) {
      const [other] = await tx.select({ id: roll.id }).from(roll).where(and(eq(roll.tenant, tenant), eq(roll.email, said.email), ne(roll.id, id)))
      if (other) return false
    }
    const { name, email, positions = [] } = said
    const settingUp = isBeingSetUp(await organizationOf(tenant, tx))
    // One that the id service was told of already is no news to it, unless it was by another address: there it waits for whoever has that.
    const told = settingUp ? positions.map((one) => before.positions.find(({ title }) => title === one.title) ?? one) : before.positions
    const isElsewhere = email !== before.email && before.claimedBy === null
    const now = { positions: isElsewhere ? told.map(({ title }): ListedPosition => ({ title, isUntold: true })) : told }
    await tx.update(roll).set({ ...(settingUp ? said : { name, email }), ...now, ...(email === before.email ? {} : { invitedAt: null }) }).where(one(tenant, id))
    return true
  })

/** Take somebody off the list: never whoever sets it up, nor somebody who is a member here by now. */
export const takeOff = async (tenant: string, id: string): Promise<void> => {
  await (await db()).delete(roll).where(and(one(tenant, id), isNull(roll.claimedBy)))
}

/** What is known of somebody who takes their place, by the session they have. */
type Placed = Pick<Session, 'sub' | 'email' | 'emailVerified' | 'name' | 'toldAt' | keyof Shared>

/**
 * Make somebody on the list a member, as it says they are. One who is a
 * member already has what it says of them too: the offices it gives them, the
 * day they became one if that is earlier, and no more probation if it has
 * none. A membership that is on hold stays so.
 */
const seat = async (tx: Transaction, { tenant, status, roles, since }: Listed, session: Placed): Promise<Member> => {
  const { sub, email, name, nickname, shownEmail, shownPhone } = session
  const [made] = await tx
    .insert(members)
    .values({ tenant, sub, email, name, nickname, shownEmail, shownPhone, status, roles, ...(since ? { joinedAt: since } : {}) })
    .onConflictDoNothing()
    .returning()
  const theirs = and(eq(members.tenant, tenant), eq(members.sub, sub))
  const already = async () => {
    const [before] = await tx.select().from(members).where(theirs).for('no key update')
    const [after] = await tx
      .update(members)
      .set({
        roles: [...new Set([...before.roles, ...roles])],
        status: before.status === 'probationary' ? status : before.status,
        joinedAt: since && since < before.joinedAt ? since : before.joinedAt,
        updatedAt: sql`now()`,
      })
      .where(theirs)
      .returning()
    await keepChange(tx, 'list', after, before)
    // What they were to its other services has changed.
    await signsInAgain(tx, tenant, sub)
    return after
  }
  const now = async () => {
    await settle(tx, tenant, sub, session)
    await keepChange(tx, 'list', made)
    const [member] = await tx.select().from(members).where(theirs)
    return member
  }
  const member = made ? await now() : await already()
  await keepWithMember(tenant, sub, tx)
  await takeMembers(tx, tenant, sub)
  await tx.delete(applications).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub)))
  await noLongerAdvises(tenant, sub, tx)
  return member
}

/**
 * Somebody signed in takes the place on the list that has an address they
 * have proven is theirs, if there is one that nobody has taken. `hadPositions`
 * is whether they hold any by that list: the id service, which was told, says
 * which they have now.
 */
export const takePlace = async (tenant: string, session: Placed): Promise<{ member: Member; hadPositions: boolean } | undefined> => {
  const { sub, email, emailVerified } = session
  if (!email || !emailVerified) return undefined
  const database = await db()
  const free = and(eq(roll.tenant, tenant), eq(roll.email, email.toLowerCase()), isNull(roll.claimedBy))
  // Most often there is none, and this is asked on the way to every page of somebody who is no member.
  const [waiting] = await database.select({ id: roll.id }).from(roll).where(free)
  if (!waiting) return undefined
  return holdingToSeat(tenant, sub, async (tx) => {
    // It is by the address that they share as they take it.
    const now = await newest(tx, tenant, sub, session)
    if (now.email?.toLowerCase() !== email.toLowerCase()) return undefined
    const organization = await organizationOf(tenant, tx)
    if (!organization || isBeingSetUp(organization)) return undefined
    // An account is one person's on it.
    const [taken] = await tx.select({ id: roll.id }).from(roll).where(and(eq(roll.tenant, tenant), eq(roll.claimedBy, sub)))
    if (taken) return undefined
    const [listed] = await tx.update(roll).set({ claimedBy: sub }).where(free).returning()
    return listed && { member: await seat(tx, listed, session), hadPositions: listed.positions.length > 0 }
  })
}

/** How many emails are on their way at once. */
const AT_ONCE = 5

/** By when an invitation that was claimed has been sent, or never will be. */
const ON_ITS_WAY_MS = 60_000

/** The organization is set up: whoever did it is a member from now on, or its advisor, from the organization they say they are from. Once, however often it is said. */
const nowSetUp = async (site: Site, session: Session, from: string | null): Promise<void> => {
  const { tenant } = site
  await holdingToSeat(tenant, session.sub, async (tx) => {
    const [done] = await tx.update(organizations).set({ setUpAt: sql`now()` }).where(and(eq(organizations.tenant, tenant), isNull(organizations.setUpAt))).returning()
    if (!done) return
    // They wrote its documents as an officer, and are a member from now on, or its advisor.
    await signsInAgain(tx, tenant, session.sub)
    if (done.advises) {
      await makeAdvisor(tx, tenant, session, from)
      return
    }
    const [theirs] = await tx.select().from(roll).where(and(eq(roll.tenant, tenant), eq(roll.claimedBy, done.organizer)))
    if (theirs) await seat(tx, theirs, session)
  })
  await askAtOnce(site, session.sub)
}

/**
 * Invite everybody on the list who has an address and was not invited yet,
 * whoever sets it up included, so they see what was sent. With the first that
 * goes out the organization is set up: there and then, since whoever has it
 * may open it while the rest are on their way. How many could not be sent, and
 * can be again one at a time; and whether it is set up now.
 *
 * Before the first of them, the id service is told who holds which position,
 * which it keeps from then on: where it can't be told, nobody is invited yet.
 *
 * Each is claimed before it is sent, so pressing twice sends none twice. One
 * that was cut off in the middle, with somebody invited and nothing said of
 * it, is finished by asking again.
 */
export const inviteEveryone = async (site: Site, session: Session, locale: string | undefined, from: string | null = null): Promise<{ sent: number; failed: number; done: boolean }> => {
  const { tenant } = site
  const database = await db()
  const listed = (await rollOf(tenant)).filter(({ email }) => email !== null)
  const waiting = listed.filter(({ invitedAt }) => invitedAt === null)
  if (waiting.length > 0 && (await handOver(site)) === 'away') return { sent: 0, failed: waiting.length, done: false }
  let done = listed.some(({ invitedAt }) => invitedAt !== null && Date.now() - invitedAt.getTime() > ON_ITS_WAY_MS)
  if (done) await nowSetUp(site, session, from)
  let [sent, failed] = [0, 0]
  const next = async (): Promise<void> => {
    const one = waiting.shift()
    if (!one) return
    const row = and(eq(roll.tenant, tenant), eq(roll.id, one.id))
    const [claimed] = await database.update(roll).set({ invitedAt: sql`now()` }).where(and(row, isNull(roll.invitedAt))).returning()
    if (!claimed?.email) return next()
    try {
      await sendInvitation(site, claimed.email, locale)
    } catch (error) {
      console.error('[members] an invitation was not sent', error)
      await database.update(roll).set({ invitedAt: null }).where(row)
      failed += 1
      return next()
    }
    sent += 1
    if (!done) {
      done = true
      await nowSetUp(site, session, from)
    }
    return next()
  }
  await Promise.all(Array.from({ length: AT_ONCE }, next))
  return { sent, failed, done }
}

/** Invite one of them, again or for the first time. False where it could not be sent. */
export const inviteAgain = async (site: Site, { id, email }: Listed, locale: string | undefined): Promise<boolean> => {
  if (!email) return false
  try {
    await sendInvitation(site, email, locale)
  } catch (error) {
    console.error('[members] an invitation was not sent', error)
    return false
  }
  await (await db()).update(roll).set({ invitedAt: sql`now()` }).where(one(site.tenant, id))
  return true
}
