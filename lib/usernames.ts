import { and, eq, ne } from 'drizzle-orm'
import { db, type Executor } from './db.ts'
import type { Member } from './members.ts'
import { members, usernames } from './schema.ts'
import { isTaken, looksOf, usernameIn } from './username.ts'

/**
 * Keep the username the id service said somebody has: undefined, as one says
 * that knows of none, changes nothing. One they had before still leads to
 * them. One that is the address of a page here is none here.
 */
export const keepUsername = async (tenant: string, sub: string, told: string | null | undefined, within?: Executor): Promise<void> => {
  if (told === undefined) return
  const database = within ?? (await db())
  const read = told === null ? undefined : usernameIn(told)
  const username = read === undefined || isTaken(read) ? null : read
  const theirs = and(eq(members.tenant, tenant), eq(members.sub, sub))
  if (username !== null) {
    // Whose it is, is the id service's to say: where it says somebody else now, it is theirs.
    await database
      .insert(usernames)
      .values({ tenant, username, sub })
      .onConflictDoUpdate({ target: [usernames.tenant, usernames.username], set: { sub } })
    await database.update(members).set({ username: null }).where(and(eq(members.tenant, tenant), eq(members.username, username), ne(members.sub, sub)))
  }
  await database.update(members).set({ username }).where(theirs)
}

/**
 * The member somebody means by an address, whether it is the one in use or
 * one from before: by what it looks like, as a keyboard may have another
 * letter for one that is in it. The id service gives no two people names that
 * look the same; where there were two all the same, it is nobody's.
 *
 * An organization's are gone through each time. They are some hundreds, and
 * so nothing of what they look like is kept that could be out of date. Two
 * questions whether anybody is found or not, so that an answer takes as long.
 */
export const whoGoesBy = async (tenant: string, typed: string): Promise<Member | undefined> => {
  const username = usernameIn(typed)
  if (username === undefined || isTaken(username)) return undefined
  const database = await db()
  const looks = looksOf(username)
  const all = await database.select({ username: usernames.username, sub: usernames.sub }).from(usernames).where(eq(usernames.tenant, tenant))
  const theirs = new Set(all.filter((one) => looksOf(one.username) === looks).map(({ sub }) => sub))
  const [only] = theirs.size === 1 ? theirs : ['']
  const [found] = await database.select().from(members).where(and(eq(members.tenant, tenant), eq(members.sub, only)))
  return found
}
