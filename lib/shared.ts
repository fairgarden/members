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

/** The username they go by, as the id service said at this sign-in, which says it with their profile where it knows of them at all. */
export const usernameFrom = (claims: Readonly<Record<string, unknown>>, supported: readonly string[] = []): string | null | undefined =>
  textIn(claims.preferred_username) ?? (supported.includes('preferred_username') ? null : undefined)

/** What they shared, as the id service said at this sign-in. */
export const sharedIn = (claims: Readonly<Record<string, unknown>>, supported: readonly string[] = []): Shared => ({
  nickname: textIn(claims.nickname) ?? (hasShown(supported) ? null : undefined),
  shownEmail: textIn(claims.email_shown) ?? null,
  shownPhone: textIn(claims.phone_number_shown) ?? null,
})
