import { and, eq, isNull } from 'drizzle-orm'
import { serverMetadata } from './auth.ts'
import { db } from './db.ts'
import { askIdService } from './id-service.ts'
import { applications, members } from './schema.ts'
import type { Site } from './site.ts'
import { keepUsername } from './usernames.ts'

/**
 * Telling the id service that somebody started to join, or is a member, which
 * it can't know: from then on, and not before, they have a username. It is
 * told of whoever asked to join and of whoever became a member in another
 * way, never of somebody who only signed in, read what joining takes, or began
 * an application they have yet to hand in.
 *
 * Once it has answered, it is not told again, unless somebody signs in and it
 * says that they have none (`refreshMember`). Until then it is told whenever
 * they are here, which is how it hears of those from before there was this.
 * Always behind whatever somebody is doing: nobody waits for it, and nothing
 * comes of it going wrong but another try.
 */

const PATIENCE_MS = 10_000
/** After a try that came to nothing, there is none for the same person until then. */
const NEXT_TRY_MS = 60_000

/** Whom it is being told of now, and until when it is not told of somebody again. For this process alone: told twice is as good as once. */
const waiting = new Map<string, number>()

/** Whether it has yet to be told of somebody, as a member or as somebody who asked and was not turned down. */
const isUntold = async (tenant: string, sub: string): Promise<boolean> => {
  const database = await db()
  const [member] = await database.select({ toldIdAt: members.toldIdAt }).from(members).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  if (member) return member.toldIdAt === null
  const [asking] = await database.select({ toldIdAt: applications.toldIdAt }).from(applications).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub), isNull(applications.declinedAt)))
  return asking?.toldIdAt === null
}

/** Whether it knows of usernames at all: one of a release before says no word of them. */
const hasUsernames = async (site: Site): Promise<boolean> => (await serverMetadata(site)).claims_supported?.includes('preferred_username') === true

/** Keep that it was told, and the username it answered with, as one from a sign-in is. Where it answered with none, whatever there is stays. */
const keepTold = async (tenant: string, sub: string, username: string | undefined): Promise<void> =>
  (await db()).transaction(async (tx) => {
    const toldIdAt = new Date()
    const [member] = await tx
      .update(members)
      .set({ toldIdAt })
      .where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
      .returning({ sub: members.sub })
    // For somebody still asking there is nowhere to keep it, nor any address: as they become a member it is told once more.
    if (!member) await tx.update(applications).set({ toldIdAt }).where(and(eq(applications.tenant, tenant), eq(applications.sub, sub)))
    else if (username) await keepUsername(tenant, sub, username, tx)
  })

const usernameOf = (answer: string): string | undefined => {
  const { status } = JSON.parse(answer) as { status?: { username?: unknown } }
  return typeof status?.username === 'string' ? status.username : undefined
}

/** Tell the id service of somebody who is joining, or has joined, where it was not told: of anybody else this does nothing. It never throws. */
export const tellOfJoining = async (site: Site, sub: string): Promise<void> => {
  const { tenant } = site
  const whose = JSON.stringify([tenant, sub])
  if (Date.now() < (waiting.get(whose) ?? 0)) return
  if (waiting.size > 1000) waiting.clear()
  waiting.set(whose, Date.now() + NEXT_TRY_MS)
  try {
    if ((await isUntold(tenant, sub)) && (await hasUsernames(site))) {
      const answer = await askIdService(site, { kind: 'Username', path: 'usernames', type: 'fg-username+jwt', subject: sub, spec: { subject: sub }, patienceMs: PATIENCE_MS })
      await keepTold(tenant, sub, usernameOf(answer))
    }
    waiting.delete(whose)
  } catch (error) {
    console.error('[members] the id service was not told that somebody is joining', error)
  }
}
