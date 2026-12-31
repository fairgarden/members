import { seenName } from './names.ts'

/**
 * What somebody shares with Members through the id service, beyond who they
 * are and an address to write to: what the other members may call them, and how
 * they may reach them. The id service keeps all of it, and asks them.
 */
export interface Shared {
  /** The name they prefer; null where they have none, or share none. Not there at all where the id service is of a release that says nothing of it. */
  nickname?: string | null
  /** Their address and their number, only where they said that other members may be shown it. */
  shownEmail?: string | null
  shownPhone?: string | null
  /** What their address on this site's services ends in, made from the name they prefer: null where they have none for now. Not there at all where the id service is of a release that knows of none. */
  username?: string | null
}

/** What this service keeps of what the id service says of somebody, by what it calls each. */
export type Claim = 'name' | 'email' | 'locale' | keyof Shared

/**
 * What the id service says of somebody, each of it as it is now: null where
 * there is none, or they share it no more, and nothing at all of what was not
 * said. An address that they have yet to prove is theirs is false, whichever
 * it is.
 */
export interface Told extends Shared {
  name?: string | null
  /** The language they read. */
  locale?: string | null
  email?: string | null | false
}

/** Asked for only where the id service has them: one from before would turn whoever signs in away for it. Signing in brings what they allowed before, and asks nobody: see `shown.ts`. */
const SHOWN = ['email_shown', 'phone_shown'] as const

/** Whether the id service knows of showing something to other people at all. */
export const hasShown = (supported: readonly string[] = []): boolean => SHOWN.some((scope) => supported.includes(scope))

/** What the request of its own asks for: those, and nothing of who they are but that it is them. */
export const shownScopes = (supported: readonly string[] = []): string[] => ['openid', ...SHOWN.filter((scope) => supported.includes(scope))]

/** What to ask the id service for as somebody signs in: who somebody is, how to write to them, and what they would show the other members. */
export const scopesFor = (supported: readonly string[] = []): string[] => ['openid', 'email', 'profile', ...SHOWN.filter((scope) => supported.includes(scope))]

/** A claim that says something: one of nothing but blanks says as much as none. */
export const textIn = (value: unknown): string | undefined => (typeof value === 'string' ? (seenName(value) ?? undefined) : undefined)

/** Which scope each claim comes with. */
const COMES_WITH = { name: 'profile', nickname: 'profile', preferred_username: 'profile', locale: 'profile', email: 'email', email_shown: 'email_shown', phone_number_shown: 'phone_shown' } as const

/**
 * What an ID token says. One that has no word of something that was asked for
 * says that there is none, or none that they share: of an id service that has
 * such a thing to say, by what it says of itself (`claims_supported`). Of
 * anything else nothing was said, and nothing is emptied by it: neither by a
 * request for something else, nor by a release that does not know of it.
 */
export const toldIn = (claims: Readonly<Record<string, unknown>>, { asked, supported = [] }: { asked: readonly string[]; supported?: readonly string[] }): Told => {
  const told = (claim: keyof typeof COMES_WITH) => textIn(claims[claim]) ?? (asked.includes(COMES_WITH[claim]) && supported.includes(claim) ? null : undefined)
  const email = told('email')
  // The id service says of one that is not proven that there is none, and of one they don't share nothing at all.
  const isUnproven = 'email' in claims && claims.email_verified !== true
  return {
    name: told('name'),
    nickname: told('nickname'),
    username: told('preferred_username'),
    locale: told('locale'),
    // Only ever one they have proven is theirs, whatever the service sends.
    email: isUnproven ? false : email,
    shownEmail: told('email_shown'),
    shownPhone: told('phone_number_shown'),
  }
}
