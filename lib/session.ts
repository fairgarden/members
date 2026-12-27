import { randomUUID } from 'node:crypto'
import { EncryptJWT, jwtDecrypt, type JWTPayload } from 'jose'
import { cookies } from 'next/headers'
import { getConfig } from './config.ts'
import { db } from './db.ts'
import { withoutValues } from './log.ts'
import type { Member } from './members.ts'
import { asOfNow } from './people.ts'
import { revoke, SESSION_HOURS } from './revocations.ts'
import type { Shared } from './shared.ts'
import type { Site } from './site.ts'

/**
 * The members session, and the state of a sign-in in progress, each kept in
 * an encrypted cookie: nothing about a session is stored server side, but that
 * one is over before its time (`revocations.ts`). Each names the tenant it was
 * made on, and is scoped to that site's path, so a session on one site is never
 * taken for one on another — on a preview, where every tenant shares an origin,
 * least of all.
 */

const COOKIES = { session: 'fg_members_session', flow: 'fg_members_flow', wanted: 'fg_members_wanted' } as const
interface Sealed {
  session: Session
  flow: Flow
  wanted: Wanted
}
type Kind = keyof Sealed

/** What `knownSession` hands on has what they share as it is now; the cookie, as it was at the sign-in. */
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
  /** What it goes by where it is over. Missing, like the two after it, in one of the release before. */
  jti?: string
  /** The sign-in it is from, as the id service knows it. Missing where that does not say. */
  sid?: string
  /** When the id service said all this, by its own clock, in milliseconds. */
  toldAt?: number
}

export interface Flow {
  tenant: string
  verifier: string
  state: string
  nonce: string
  returnTo: string
  /** What was asked for. Missing in one of the release before. */
  scope?: string[]
  /** What was asked, where it was not to sign in: only what to show the other members. From here alone, and never from what the browser brings back. */
  asks?: 'shown'
  /** The language of the page they left for that, to come back to. */
  locale?: string
  /** The address on the tag of whoever they say they met, where saying so is what they sign in for. Said once this sign-in is over, and by no other: whoever signs in next in the same browser never said it. */
  met?: string
}

/** The page somebody was on the way to as a sign-in of theirs came to nothing. */
interface Wanted {
  tenant: string
  page: string
}

/** What a cookie is, sealed in with it: whoever has one can send it under the name of another. Of this app, since others may have the same secret. */
const typeOf = (kind: Kind) => `fg-members-${kind}`

/**
 * What only that kind has of the cookies of the release before, which say
 * nothing of what they are. For this release alone: the next takes this out,
 * and what goes by it in `open`, since none of those lasts longer than a
 * session does.
 */
const KNOWN_BY = { session: 'emailVerified', flow: 'verifier', wanted: 'page' } as const satisfies { [Of in Kind]: keyof Sealed[Of] }

const seal = (kind: Kind, payload: JWTPayload, expires: string) =>
  new EncryptJWT(payload)
    .setProtectedHeader({ alg: 'dir', enc: 'A256GCM', typ: typeOf(kind) })
    .setIssuedAt()
    .setExpirationTime(expires)
    .encrypt(getConfig().sessionKeys[0])

// Sealed with the newest key; opened with whichever still works, so a cookie
// sealed before a rotation outlives it. One made on another site is none here.
const open = async <Of extends Kind>(site: Site, kind: Of): Promise<Sealed[Of] | undefined> => {
  const value = (await cookies()).get(COOKIES[kind])?.value
  if (!value) return undefined
  for (const key of getConfig().sessionKeys) {
    try {
      const { payload, protectedHeader } = await jwtDecrypt(value, key)
      const isOne = protectedHeader.typ === undefined ? KNOWN_BY[kind] in payload : protectedHeader.typ === typeOf(kind)
      return isOne && payload.tenant === site.tenant ? (payload as unknown as Sealed[Of]) : undefined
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

export interface Known {
  session?: Session
  /** The member it is of, where they are one. */
  member?: Member
}

/**
 * Who is signed in on this site, if anybody is. It is asked each time, so one
 * whose session is over is nobody until they sign in again. Where that cannot
 * be looked up it throws, and nobody is taken for either.
 */
export const knownSession = async (site: Site): Promise<Known> => {
  const session = await open(site, 'session')
  if (!session) return {}
  return (
    (await asOfNow(session).catch((error: unknown) => {
      throw withoutValues(error)
    })) ?? {}
  )
}

/** The session on this site, if there is one: one made on another is none. */
export const currentSession = async (site: Site): Promise<Session | undefined> => (await knownSession(site)).session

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
    sealed = await seal('session', payload, `${SESSION_HOURS}h`)
    if (sealed.length <= LONGEST_COOKIE) break
  }
  return sealed
}

export const startSession = async (site: Site, session: Omit<Session, 'tenant' | 'jti'>, as: { isMember: boolean }) => {
  ;(await cookies()).set(
    COOKIES.session,
    await sealSession({ ...session, tenant: site.tenant, jti: randomUUID() }, as),
    { ...cookieOptions(site), maxAge: SESSION_HOURS * 60 * 60 }
  )
}

/**
 * Sign out of this site: here, and wherever else a copy of the cookie is. Gives
 * back the session that was, which the id service is told of. This browser is
 * signed out whether or not the copies could be.
 */
export const endSession = async (site: Site): Promise<Session | undefined> => {
  const session = await open(site, 'session')
  ;(await cookies()).delete({ name: COOKIES.session, path: cookiePath(site) })
  if (session?.jti) {
    try {
      await revoke(await db(), site.tenant, 'session', session.jti)
    } catch (error) {
      console.error('[members] a session could not be ended but in its own browser', withoutValues(error))
    }
  }
  return session
}

export const saveFlow = async (site: Site, flow: Omit<Flow, 'tenant'>) => {
  ;(await cookies()).set(COOKIES.flow, await seal('flow', { ...flow, tenant: site.tenant }, '10m'), {
    ...cookieOptions(site),
    maxAge: 10 * 60,
  })
}

export const takeFlow = async (site: Site): Promise<Flow | undefined> => {
  const flow = await open(site, 'flow')
  ;(await cookies()).delete({ name: COOKIES.flow, path: cookiePath(site) })
  return flow
}

/** For the next sign-in to go on to, from a page that says what became of this one. */
export const saveWanted = async (site: Site, page: string) => {
  ;(await cookies()).set(COOKIES.wanted, await seal('wanted', { page, tenant: site.tenant }, '10m'), { ...cookieOptions(site), maxAge: 10 * 60 })
}

export const wantedPage = async (site: Site): Promise<string | undefined> => (await open(site, 'wanted'))?.page
