import { revokeSessions } from '@fairgarden/policy/signals'
import { signingKey } from './client-keys.ts'
import { procedureUrl } from './policy-deliveries.ts'
import type { Site } from './site.ts'

/**
 * Tell procedure that what somebody is to the organization has changed. What
 * they may do there is known from when they signed in, so they do that again.
 * Where it cannot be told, that is until their session there ends by itself,
 * and what changed here has changed either way.
 */
export const signInAgain = async (site: Site, sub: string): Promise<void> => {
  const procedure = procedureUrl(site)
  if (!procedure) return
  try {
    await revokeSessions({ issuer: site.url, key: await signingKey(site.tenant), to: procedure }, { issuer: site.issuer, sub }, 'What they are to the organization has changed')
  } catch (error) {
    console.error('[members] procedure was not told to have somebody sign in again', error)
  }
}
