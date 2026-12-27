import { newerClaims } from '@fairgarden/policy/signals'
import { findMember, type Member } from '@fairgarden/members/lib/members'
import { changeClaims, rememberSignIn } from '@fairgarden/members/lib/people'
import type { Told } from '@fairgarden/members/lib/shared'

let last = 0

/** When a sign-in is from, for a test where nothing else turns on it: later than any before it, as somebody's next always is. */
export const justNow = (): number => (last = Math.max(Date.now(), last + 1))

/** Somebody signs in, and their ID token tells this. The member they are then, if they are one. */
export const signsIn = async (tenant: string, sub: string, told: Told): Promise<Member | undefined> => {
  await rememberSignIn(tenant, { sub, toldAt: justNow() }, told)
  return findMember(tenant, sub)
}

/** The id service says that this has changed of somebody, by the names it has for each. */
export const isTold = async (tenant: string, sub: string, claims: Record<string, string | boolean | null>, at = justNow()): Promise<Member | undefined> => {
  await changeClaims(tenant, { sub, at: new Date(at), newerThan: (known) => newerClaims(claims, new Date(at), known) })
  return findMember(tenant, sub)
}
