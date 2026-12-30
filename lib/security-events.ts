import { decodeJwt } from 'jose'
import { atMost } from '@fairgarden/policy/delivery'
import { receiveEvent } from '@fairgarden/policy/signals'
import { serverMetadata } from './auth.ts'
import { withoutValues } from './log.ts'
import { changeClaims } from './people.ts'
import { positionsChanged } from './positions.ts'
import { holding, revoke } from './revocations.ts'
import { resolveSite, type Site } from './site.ts'
import { unwritableIn } from './writable.ts'

/** The claim by which the id service says that somebody's positions are others now. */
const POSITIONS = 'positions'

/**
 * `POST /api/v1alpha1/securityevents`: what is known here of somebody from
 * when they signed in has changed, and they need not sign in again for that to
 * hold. The contract is `@fairgarden/policy`'s: see its `signals.ts`.
 *
 * Only the id service is listened to. It says that every session of somebody is
 * over, or those of one sign-in; or what they let this service know now. That
 * somebody holds other positions than before it says by how many there are,
 * whatever that number was, and is then asked which: see `positions.ts`. What
 * else they are to the organization is kept here, and nobody else's to say.
 */
export const takeEvent = async (request: Request, segment: unknown): Promise<Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  const { tenant, issuer, url } = site
  const said = await saidIn(request)
  // As `receiveEvent` refuses what makes no sense. It would come to nothing each time that it is sent again.
  if (unwritableIn(said, 'event')) return Response.json({ err: 'invalid_request', description: 'It has a character that no text has.' }, { status: 400, headers: { 'Cache-Control': 'no-store', 'Content-Language': 'en' } })
  try {
    return await receiveEvent(request, {
      audience: url,
      subjects: issuer,
      id: {
        // Asked for only where it says that it is from there, which `receiveEvent` is still to check: any other is refused before any key is looked for.
        jwks: said?.iss === issuer ? await keysOf(site) : '',
        endSessions: ({ sub, before }) => holding(tenant, sub, (tx) => revoke(tx, tenant, 'told', sub, before)),
        endSignIn: ({ sub, sid }) => holding(tenant, sub, (tx) => revoke(tx, tenant, 'sign-in', sid)),
        changeClaims: async (change) => {
          await changeClaims(tenant, change)
          if (POSITIONS in change.newerThan(() => undefined)) await positionsChanged(site, change.sub)
        },
      },
    })
  } catch (error) {
    console.error('[members] an event could not be taken', withoutValues(error))
    return failure(503, 'ServiceUnavailable', 'It could not be taken just now. Send it again.')
  }
}

/** Where the id service says that its keys are. */
const keysOf = async (site: Site): Promise<string> => {
  const { jwks_uri: keys } = await serverMetadata(site)
  if (!keys) throw new Error('The id service does not say where its keys are')
  return keys
}

/** What an event says, before it is known to be from whom it says it is: undefined for what is none. */
const saidIn = async (request: Request) => {
  try {
    return decodeJwt(await atMost(request.clone(), 16 * 1024).text())
  } catch {
    return undefined
  }
}

const failure = (code: number, reason: string, message: string) =>
  Response.json({ apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message }, { status: code, headers: { 'Cache-Control': 'no-store' } })
