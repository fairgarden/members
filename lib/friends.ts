import { and, eq, inArray, isNotNull, isNull, ne, or, sql } from 'drizzle-orm'
import { db } from './db.ts'
import { ASKED_DAYS } from './hours-written.ts'
import { calledBy } from './listing.ts'
import { friends, members } from './schema.ts'
import { STANDING } from './standing.ts'

/**
 * Members who are friends here: to find each other by, and nothing else. It is
 * for the two of them alone, whoever else asks, and lets neither see anything
 * that the other members do not. Whoever asked is told of a yes, and of
 * nothing else; an end is told to nobody.
 */

/** How one member stands to another: they asked, or are asked, or are friends. */
export type Friendship = 'none' | 'asked' | 'asks' | 'friends'

const isLive = sql<boolean>`(${friends.since} is not null or ${friends.createdAt} > now() - ${ASKED_DAYS} * interval '1 day')`
const from = (tenant: string, asker: string, asked: string) => and(eq(friends.tenant, tenant), eq(friends.asker, asker), eq(friends.asked, asked))
const between = (tenant: string, one: string, other: string) => or(from(tenant, one, other), from(tenant, other, one))

/** How somebody stands to another member. That the other said no is not in it. */
export const friendshipOf = async (tenant: string, sub: string, other: string): Promise<Friendship> => {
  const found = await (await db()).select().from(friends).where(and(between(tenant, sub, other), isLive))
  if (found.some(({ since }) => since)) return 'friends'
  if (found.some(({ asker, answeredAt }) => asker === other && !answeredAt)) return 'asks'
  return found.some(({ asker }) => asker === sub) ? 'asked' : 'none'
}

/** The same, by what the other's page goes by. */
export const friendshipWith = async (tenant: string, sub: string, id: string): Promise<Friendship> => {
  const [other] = await (await db()).select({ sub: members.sub }).from(members).where(and(eq(members.tenant, tenant), eq(members.id, id)))
  return other ? friendshipOf(tenant, sub, other.sub) : 'none'
}

/** Ask another member to be friends, or say yes where they asked first: they may have said no to that before. Asked twice, they are asked once. */
export const befriend = async (tenant: string, sub: string, other: string): Promise<void> => {
  if (sub === other) return
  await (await db()).transaction(async (tx) => {
    // The two of them could ask at once: the second says yes to the first.
    await tx.execute(sql`select pg_advisory_xact_lock(hashtext(${`friends ${tenant} ${[sub, other].sort().join(' ')}`}))`)
    await tx.delete(friends).where(and(between(tenant, sub, other), sql`not ${isLive}`))
    const found = await tx.select().from(friends).where(between(tenant, sub, other))
    if (found.some(({ since }) => since)) return
    if (found.some(({ asker }) => asker === other)) await tx.update(friends).set({ since: sql`now()`, answeredAt: sql`now()` }).where(from(tenant, other, sub))
    else await tx.insert(friends).values({ tenant, asker: sub, asked: other }).onConflictDoNothing()
  })
}

/** They would rather not. Whoever asked sees what they saw before. */
export const declineFriend = async (tenant: string, sub: string, asker: string): Promise<void> => {
  await (await db()).update(friends).set({ answeredAt: sql`now()` }).where(and(from(tenant, asker, sub), isNull(friends.answeredAt)))
}

/** Either ends it, and nothing of it is kept. */
export const endFriendship = async (tenant: string, sub: string, other: string): Promise<void> => {
  await (await db()).delete(friends).where(and(between(tenant, sub, other), isNotNull(friends.since)))
}

/** Whether anybody they can see asks them. */
export const isAskedByFriend = async (tenant: string, sub: string): Promise<boolean> => {
  const [one] = await (await db())
    .select({ asker: friends.asker })
    .from(friends)
    .innerJoin(members, and(eq(members.tenant, friends.tenant), eq(members.sub, friends.asker)))
    .where(and(eq(friends.tenant, tenant), eq(friends.asked, sub), isNull(friends.since), isNull(friends.answeredAt), isLive, inArray(members.status, [...STANDING])))
    .limit(1)
  return one !== undefined
}

/** One of somebody's friends, or of those who ask, or whom they asked. */
export interface Friend {
  id: string
  username: string | null
  name: string | null
}

export interface Friends {
  friends: Friend[]
  /** Who asks them. */
  asks: Friend[]
  /** Whom they asked, and who has not said yes. */
  asked: Friend[]
}

/** Everybody somebody is friends with, by name, and who is still to answer: those in good standing, as in the member list. */
export const friendsOf = async (tenant: string, sub: string, locale: string): Promise<Friends> => {
  const found = await (await db())
    .select({ asker: friends.asker, since: friends.since, answeredAt: friends.answeredAt, sub: members.sub, id: members.id, username: members.username, nickname: members.nickname, name: members.name })
    .from(friends)
    .innerJoin(members, and(eq(members.tenant, friends.tenant), or(eq(members.sub, friends.asker), eq(members.sub, friends.asked)), ne(members.sub, sub)))
    .where(and(eq(friends.tenant, tenant), or(eq(friends.asker, sub), eq(friends.asked, sub)), isLive, inArray(members.status, [...STANDING])))
  const { compare } = new Intl.Collator(locale, { numeric: true })
  const those = (are: (one: (typeof found)[number]) => boolean): Friend[] =>
    found
      .filter(are)
      .map(({ id, username, ...member }) => ({ id, username, name: calledBy(member) }))
      .sort((one, other) => compare(one.name ?? '', other.name ?? '') || (one.id < other.id ? -1 : 1))
  return {
    friends: those(({ since }) => since !== null),
    asks: those(({ since, asker, answeredAt }) => !since && asker !== sub && !answeredAt),
    asked: those(({ since, asker }) => !since && asker === sub),
  }
}
