import { and, asc, eq, isNotNull, isNull, or, sql } from 'drizzle-orm'
import { db, type Executor } from './db.ts'
import { sendInvitation } from './invitations.ts'
import { advisors, members } from './schema.ts'
import type { Session } from './session.ts'
import type { Site } from './site.ts'

/**
 * Whoever helps an organization from outside it: who set it up for the group,
 * or somebody from the organization it is a part of. They are no member, and
 * have no part in what is decided: its other services are told that they are
 * an advisor, which in procedure is to read what members read, and write
 * drafts. Whoever lets people in can have one, and can end it at any time.
 */

export type Advisor = typeof advisors.$inferSelect

const one = (tenant: string, id: string) => and(eq(advisors.tenant, tenant), eq(advisors.id, id))
const theirs = (tenant: string, sub: string) => and(eq(advisors.tenant, tenant), eq(advisors.sub, sub))

/** Whether somebody advises it, by who they are. */
export const findAdvisor = async (tenant: string, sub: string): Promise<Advisor | undefined> => {
  const [found] = await (await db()).select().from(advisors).where(theirs(tenant, sub))
  return found
}

/** Everyone who does, and whoever was asked to and has not signed in yet, by name. */
export const advisorsOf = async (tenant: string): Promise<Advisor[]> =>
  (await db()).select().from(advisors).where(eq(advisors.tenant, tenant)).orderBy(asc(sql`lower(${advisors.name})`), asc(advisors.createdAt))

/** Those who have signed in, whom every member may know of: they read what members do. */
export const advisingNow = async (tenant: string): Promise<Pick<Advisor, 'name' | 'organization'>[]> =>
  (await db())
    .select({ name: advisors.name, organization: advisors.organization })
    .from(advisors)
    .where(and(eq(advisors.tenant, tenant), isNotNull(advisors.sub)))
    .orderBy(asc(sql`lower(${advisors.name})`), asc(advisors.createdAt))

/** Whoever set it up for the group is its advisor from the moment its members are invited. */
export const makeAdvisor = async (tx: Executor, tenant: string, { sub, email, name }: Pick<Session, 'sub' | 'email' | 'name'>, organization: string | null): Promise<void> => {
  const address = email?.toLowerCase() ?? null
  await tx.delete(advisors).where(and(eq(advisors.tenant, tenant), address ? or(eq(advisors.sub, sub), eq(advisors.email, address)) : eq(advisors.sub, sub)))
  await tx.insert(advisors).values({ tenant, name: name ?? address ?? '', email: address, organization, sub, since: sql`now()` })
}

const MOST_ADVISORS = 50

export type Asked = 'sent' | 'not-sent' | 'member' | 'too-many'

/** Ask somebody to be one, by email. Asking again sends it again, with what is said of them now. */
export const askAdvisor = async (site: Site, { name, email, organization }: { name: string; email: string; organization: string | null }, locale: string | undefined): Promise<Asked> => {
  const { tenant } = site
  const database = await db()
  // A member reads and writes all of it already, and has a say in it.
  const [member] = await database.select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), eq(sql`lower(${members.email})`, email)))
  if (member) return 'member'
  const known = await advisorsOf(tenant)
  if (known.length >= MOST_ADVISORS && !known.some((other) => other.email === email)) return 'too-many'
  try {
    await sendInvitation(site, email, locale)
  } catch (error) {
    console.error('[members] an invitation was not sent', error)
    return 'not-sent'
  }
  const said = { name, organization, invitedAt: sql`now()` }
  await database.insert(advisors).values({ tenant, email, ...said }).onConflictDoUpdate({ target: [advisors.tenant, advisors.email], set: said })
  return 'sent'
}

/** Somebody signed in who is no member: they are an advisor if they were asked to be, by an address they have proven is theirs. */
export const takeUpAdvising = async (tenant: string, { sub, email, emailVerified }: Pick<Session, 'sub' | 'email' | 'emailVerified'>): Promise<void> => {
  if (!email || !emailVerified) return
  const database = await db()
  if (await findAdvisor(tenant, sub)) return
  await database
    .update(advisors)
    .set({ sub, since: sql`now()` })
    .where(and(eq(advisors.tenant, tenant), eq(advisors.email, email.toLowerCase()), isNull(advisors.sub)))
}

/** They are none any more: who that was, where they had signed in. */
export const endAdvisor = async (tenant: string, id: string): Promise<string | undefined> => {
  if (!/^[0-9a-f-]{36}$/.test(id)) return undefined
  const [ended] = await (await db()).delete(advisors).where(one(tenant, id)).returning()
  return ended?.sub ?? undefined
}

/** They stop, or are a member from now on. */
export const noLongerAdvises = async (tenant: string, sub: string, executor?: Executor): Promise<boolean> =>
  (await (executor ?? (await db())).delete(advisors).where(theirs(tenant, sub)).returning({ id: advisors.id })).length > 0
