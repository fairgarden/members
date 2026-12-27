import { EncryptJWT, jwtDecrypt, type JWTPayload } from 'jose'
import { cookies } from 'next/headers'
import { getConfig } from './config.ts'
import type { Shared } from './shared.ts'
import type { Site } from './site.ts'

/**
 * The members session, and the state of a sign-in in progress, each kept in
 * an encrypted cookie: nothing about a session is stored server side. Each
 * names the tenant it was made on, and is scoped to that site's path, so a
 * session on one site is never taken for one on another — on a preview,
 * where every tenant shares an origin, least of all.
 */

const SESSION_COOKIE = 'fg_members_session'
const FLOW_COOKIE = 'fg_members_flow'
const SESSION_HOURS = 12

export interface Session extends Shared {
  /** The site it was made on: a tenant's hostname. */
  tenant: string
  sub: string
  /** Null when they have not verified it yet, and missing when they did not share it. */
  email?: string | null
  emailVerified: boolean
  name: string | null
  /** Sent back to the id service when signing out, to say who. Without it, that asks. */
  idToken?: string
}

export interface Flow {
  tenant: string
  verifier: string
  state: string
  nonce: string
  returnTo: string
  /** What was asked, where it was not to sign in: only what to show the other members. From here alone, and never from what the browser brings back. */
  asks?: 'shown'
  /** The language of the page they left for that, to come back to. */
  locale?: string
  /** The address on the tag of whoever they say they met, where saying so is what they sign in for. Said once this sign-in is over, and by no other: whoever signs in next in the same browser never said it. */
  met?: string
}

const seal = (payload: JWTPayload, expires: string) =>
  new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
    .setIssuedAt()
    .setExpirationTime(expires)
    .encrypt(getConfig().sessionKeys[0])

// Sealed with the newest key; opened with whichever still works, so a cookie
// sealed before a rotation outlives it.
const open = async <T>(value: string | undefined): Promise<T | undefined> => {
  if (!value) return undefined
  for (const key of getConfig().sessionKeys) {
    try {
      const { payload } = await jwtDecrypt(value, key)
      return payload as T
    } catch {
      // not this key, or not a cookie of ours
    }
  }
  return undefined
}

// Only this site's own paths: inside a monolith the other apps share the
// origin, and on a preview every tenant does.
const cookiePath = (site: Site) => site.basePath || '/'

const cookieOptions = (site: Site) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: site.url.startsWith('https:'),
  path: cookiePath(site),
})

/** The session on this site, if there is one: one made on another is none. */
export const currentSession = async (site: Site): Promise<Session | undefined> => {
  const session = await open<Session>((await cookies()).get(SESSION_COOKIE)?.value)
  return session?.tenant === site.tenant ? session : undefined
}

/** The longest a cookie's value may be, with room for its name and what goes with it: past 4,096 characters a browser drops it without a word. */
export const LONGEST_COOKIE = 3800

/**
 * Seal a session so that a browser keeps it, whatever somebody is called: two
 * names of 200 letters are most of a cookie by themselves in some scripts, and
 * the ID token says both again. What goes first is what can be done without.
 */
export const sealSession = async ({ idToken, name, nickname, username, shownEmail, shownPhone, ...least }: Session, { isMember }: { isMember: boolean }): Promise<string> => {
  // A member's row has these. For anybody else they are what joining would start it with.
  const known = isMember ? { name: null } : { name, nickname, username, shownEmail, shownPhone }
  let sealed = ''
  for (const payload of [{ ...least, ...known, idToken }, { ...least, ...known }, { ...least, name: null }]) {
    sealed = await seal(payload, `${SESSION_HOURS}h`)
    if (sealed.length <= LONGEST_COOKIE) break
  }
  return sealed
}

export const startSession = async (site: Site, session: Omit<Session, 'tenant'>, as: { isMember: boolean }) => {
  ;(await cookies()).set(
    SESSION_COOKIE,
    await sealSession({ ...session, tenant: site.tenant }, as),
    { ...cookieOptions(site), maxAge: SESSION_HOURS * 60 * 60 }
  )
}

export const endSession = async (site: Site) => {
  ;(await cookies()).delete({ name: SESSION_COOKIE, path: cookiePath(site) })
}

export const saveFlow = async (site: Site, flow: Omit<Flow, 'tenant'>) => {
  ;(await cookies()).set(FLOW_COOKIE, await seal({ ...flow, tenant: site.tenant }, '10m'), {
    ...cookieOptions(site),
    maxAge: 10 * 60,
  })
}

export const takeFlow = async (site: Site): Promise<Flow | undefined> => {
  const store = await cookies()
  const flow = await open<Flow>(store.get(FLOW_COOKIE)?.value)
  store.delete({ name: FLOW_COOKIE, path: cookiePath(site) })
  return flow?.tenant === site.tenant ? flow : undefined
}
