import { decodeJwt } from 'jose'
import { atMost } from '@fairgarden/policy/delivery'
import { receiveEvent } from '@fairgarden/policy/signals'
import { serverMetadata } from './auth.ts'
import { withoutValues } from './log.ts'
import { changeClaims } from './people.ts'
import { holding, revoke } from './revocations.ts'
import { resolveSite, type Site } from './site.ts'

/**
 * `POST /api/v1alpha1/securityevents`: what is known here of somebody from
 * when they signed in has changed, and they need not sign in again for that to
 * hold. The contract is `@fairgarden/policy`'s: see its `signals.ts`.
 *
 * Only the id service is listened to. It says that every session of somebody is
 * over, or those of one sign-in; or what they let this service know now. What
 * they are to the organization is kept here, and nobody else's to say.
 */
export const takeEvent = async (request: Request, segment: unknown): Promise<Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  const { tenant, issuer, url } = site
  try {
    return await receiveEvent(request, {
      audience: url,
      subjects: issuer,
      id: {
        jwks: await keysOf(site, request),
        endSessions: ({ sub, before }) => holding(tenant, sub, (tx) => revoke(tx, tenant, 'told', sub, before)),
        endSignIn: ({ sub, sid }) => holding(tenant, sub, (tx) => revoke(tx, tenant, 'sign-in', sid)),
        changeClaims: (change) => changeClaims(tenant, change),
      },
    })
  } catch (error) {
    console.error('[members] an event could not be taken', withoutValues(error))
    return failure(503, 'ServiceUnavailable', 'It could not be taken just now. Send it again.')
  }
}

/**
 * Where the id service says that its keys are. It is asked only for an event
 * that says it is from there, which `receiveEvent` is still to check: any
 * other is refused before any key is looked for.
 */
const keysOf = async (site: Site, request: Request): Promise<string> => {
  if (!(await saysItIsFrom(site.issuer, request))) return ''
  const { jwks_uri: keys } = await serverMetadata(site)
  if (!keys) throw new Error('The id service does not say where its keys are')
  return keys
}

const saysItIsFrom = async (issuer: string, request: Request): Promise<boolean> => {
  try {
    return decodeJwt(await atMost(request.clone(), 16 * 1024).text()).iss === issuer
  } catch {
    return false
  }
}

const failure = (code: number, reason: string, message: string) =>
  Response.json({ apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message }, { status: code, headers: { 'Cache-Control': 'no-store' } })
