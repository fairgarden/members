import { importJWK, SignJWT } from 'jose'
import { signingKey } from './client-keys.ts'
import { getConfig } from './config.ts'
import type { Site } from './site.ts'

/**
 * What this service has the id service do, by that one's own API. Each
 * request is signed with the key this service signs in with, is about one
 * person or one address, and is good once.
 */

const VERSION = 'id.fairgarden.org/v1alpha1'

export interface Asked {
  kind: 'Invitation' | 'Username'
  /** Where it takes them, under its API. */
  path: string
  /** What the token is typed as, so that one for another purpose is none for this. */
  type: string
  /** Whom it is about. */
  subject: string
  spec: Record<string, unknown>
  patienceMs: number
}

/** What it answered, as it is; it throws where that is anything but yes. */
export const askIdService = async (site: Site, { kind, path, type, subject, spec, patienceMs }: Asked): Promise<string> => {
  const jwk = await signingKey(site.tenant)
  const token = await new SignJWT()
    .setProtectedHeader({ alg: jwk.alg, kid: jwk.kid, typ: type })
    .setIssuer(getConfig().clientId)
    .setAudience(site.issuer)
    .setSubject(subject)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(await importJWK(jwk, jwk.alg))
  const response = await fetch(`${site.issuer}/api/v1alpha1/${path}`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ apiVersion: VERSION, kind, spec }),
    signal: AbortSignal.timeout(patienceMs),
    redirect: 'error',
  })
  const answer = await response.text()
  if (!response.ok) throw new Error(`The id service answered ${response.status}: ${answer.slice(0, 500)}`)
  return answer
}
