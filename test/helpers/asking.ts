import { createHash } from 'node:crypto'
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose'
import { vi } from 'vitest'

/** Another service of a site, which signs what it asks with a key that it publishes at its own address. */

export interface Asked {
  iss?: string
  aud?: string
  typ?: string
  /** What it signs, where that is something else than it sends. */
  signs?: string
  iat?: number
  /** Whom or what its token is about, and what it says besides. */
  sub?: string
  claims?: Record<string, unknown>
}

const keyOf = async (kid: string) => {
  const { privateKey, publicKey } = await generateKeyPair('ES256')
  return { sign: privateKey, jwk: { ...(await exportJWK(publicKey)), kid, alg: 'ES256' } as JWK }
}

export const useServices = async (services: Record<string, string>) => {
  const keys = new Map(await Promise.all(Object.entries(services).map(async ([name, url]) => [name, { url, ...(await keyOf(name)) }] as const)))
  const really = fetch
  /** Has each of them answer for its keys. */
  const publish = () =>
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      const found = [...keys.values()].find((one) => String(url) === `${one.url}/auth/jwks`)
      return found ? Response.json({ keys: [found.jwk] }) : really(url, init)
    })
  const signed = async (name: string, tenant: string, text: string, typ: string, as: Asked) => {
    const [key, now] = [keys.get(name)!, as.iat ?? Math.floor(Date.now() / 1000)]
    const token = new SignJWT({ ...as.claims, digest: createHash('sha256').update(as.signs ?? text).digest('base64url') })
      .setProtectedHeader({ alg: 'ES256', kid: name, typ: as.typ ?? typ })
      .setIssuer(as.iss ?? key.url)
      .setAudience(as.aud ?? `https://${tenant}`)
      .setIssuedAt(now)
      .setExpirationTime(now + 60)
    return { host: tenant, 'x-forwarded-proto': 'https', authorization: `Bearer ${await (as.sub === undefined ? token : token.setSubject(as.sub)).sign(key.sign)}` }
  }
  /** A request as one of them makes it, to `path` on a tenant's site. */
  const request = async (name: string, tenant: string, path: string, typ: string, body: unknown, as: Asked = {}): Promise<Request> => {
    const text = JSON.stringify(body)
    return new Request(`https://${tenant}${path}`, { method: 'POST', body: text, headers: await signed(name, tenant, text, typ, as) })
  }
  /** The same for a list, where it signs the address: what comes after `/api/v1alpha1/`. */
  const list = async (name: string, tenant: string, path: string, typ: string, claims: Record<string, unknown>, as: Asked = {}): Promise<Request> =>
    new Request(`https://${tenant}/api/v1alpha1/${path}`, { headers: await signed(name, tenant, path, typ, { ...as, claims }) })
  /** Another key at the same address from now on: what the one before signed is nobody's. */
  const anotherKey = async (name: string) => keys.set(name, { ...keys.get(name)!, ...(await keyOf(name)) })
  return { publish, request, list, anotherKey }
}
