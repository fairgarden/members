import { importJWK, SignJWT } from 'jose'
import { signingKey } from './client-keys.ts'
import { getConfig } from './config.ts'
import type { Site } from './site.ts'

/**
 * Having the id service invite somebody to have an account, by email: the
 * first says that the organization is set up, and that anybody can have one
 * from then on. The contract, `Invitation`, is the id service's: the request
 * is signed with the key this service signs in with, for one address, once.
 */

const VERSION = 'id.fairgarden.org/v1alpha1'
const TOKEN_TYPE = 'fg-invitation+jwt'
/** An email is sent before it answers. */
const PATIENCE_MS = 20_000

export const sendInvitation = async (site: Site, email: string, locale: string | undefined): Promise<void> => {
  const jwk = await signingKey(site.tenant)
  const token = await new SignJWT()
    .setProtectedHeader({ alg: jwk.alg, kid: jwk.kid, typ: TOKEN_TYPE })
    .setIssuer(getConfig().clientId)
    .setAudience(site.issuer)
    .setSubject(email)
    .setJti(crypto.randomUUID())
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(await importJWK(jwk, jwk.alg))
  const response = await fetch(`${site.issuer}/api/v1alpha1/invitations`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({ apiVersion: VERSION, kind: 'Invitation', spec: { email, url: site.url, ...(locale ? { locale } : {}) } }),
    signal: AbortSignal.timeout(PATIENCE_MS),
    redirect: 'error',
  })
  if (!response.ok) throw new Error(`The id service answered ${response.status}: ${(await response.text()).slice(0, 500)}`)
}
