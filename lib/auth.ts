import * as client from 'openid-client'
import { getConfig } from './config.ts'
import { requestedScopes, type Address } from './policy.ts'
import type { Flow } from './session.ts'
import type { Site } from './site.ts'

/**
 * Signing in with the id service, as an ordinary OpenID Connect client:
 * authorization code with PKCE, a confidential client when it has a secret.
 * What it asks for is the policy's `scopes` decision: an address, say, only
 * when the organization's rules for joining read one. Each site signs in with
 * the id service's issuer for its own tenant.
 */

const discovered = new Map<string, Promise<client.Configuration>>()

export const oidcConfiguration = (site: Pick<Site, 'issuer'>): Promise<client.Configuration> => {
  const { clientId, clientSecret } = getConfig()
  const { issuer } = site
  const known = discovered.get(issuer)
  if (known) return known
  // A preview can be asked for any number of tenants.
  if (discovered.size > 200) discovered.clear()
  const found = client
    .discovery(
      new URL(issuer),
      clientId,
      undefined,
      clientSecret ? client.ClientSecretBasic(clientSecret) : client.None(),
      // An http issuer is only ever local development.
      issuer.startsWith('http:') ? { execute: [client.allowInsecureRequests] } : undefined
    )
    .catch((error: unknown) => {
      discovered.delete(issuer)
      throw error
    })
  discovered.set(issuer, found)
  return found
}

const callbackUrl = (site: Site) => `${site.url}/auth/callback`

/**
 * Where to send the browser to sign in, and what to remember until it is
 * back. `consent` asks the person again what to share, for when they
 * declined something joining needs.
 */
export const beginSignIn = async (
  site: Site,
  returnTo: string,
  { consent = false } = {}
): Promise<{ url: URL; flow: Omit<Flow, 'tenant'> }> => {
  const configuration = await oidcConfiguration(site)
  const verifier = client.randomPKCECodeVerifier()
  const flow: Omit<Flow, 'tenant'> = {
    verifier,
    state: client.randomState(),
    nonce: client.randomNonce(),
    returnTo,
  }
  const url = client.buildAuthorizationUrl(configuration, {
    redirect_uri: callbackUrl(site),
    scope: (await requestedScopes(site.tenant)).join(' '),
    ...(consent ? { prompt: 'consent' } : {}),
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
    state: flow.state,
    nonce: flow.nonce,
  })
  return { url, flow }
}

/**
 * Exchange the code the id service sent back for who signed in, and how to
 * address them, which is for the browser to go by rather than for the session.
 */
export const completeSignIn = async (site: Site, search: string, flow: Flow) => {
  const configuration = await oidcConfiguration(site)
  // Rebuilt from the site's URL, so the redirect URI matches exactly
  // whatever proxy the request came through.
  const current = new URL(`${callbackUrl(site)}${search}`)
  const tokens = await client.authorizationCodeGrant(configuration, current, {
    pkceCodeVerifier: flow.verifier,
    expectedState: flow.state,
    expectedNonce: flow.nonce,
  })
  const claims = tokens.claims()!
  const addressIn = (value: unknown) => (value && typeof value === 'object' ? (value as Address) : undefined)
  const address = addressIn(claims.address)
  const residentialAddress = addressIn(claims.residential_address)
  const textIn = (value: unknown) => (typeof value === 'string' && value ? value : undefined)
  const emailVerified = claims.email_verified === true
  return {
    session: {
      sub: claims.sub,
      // Only ever one they have proven is theirs, whatever the service sends.
      ...('email' in claims ? { email: (emailVerified && textIn(claims.email)) || null } : {}),
      emailVerified,
      name: textIn(claims.name) ?? null,
      ...(address ? { address } : {}),
      ...(residentialAddress ? { residentialAddress } : {}),
      idToken: tokens.id_token!,
    },
    preferences: {
      locale: textIn(claims.locale),
      // With their profile shared there are always pronouns, so a gender
      // missing beside them is one they keep to themselves, which is null.
      // With neither, they did not share any of it, and this says nothing.
      gender: textIn(claims.gender) ?? ('pronouns' in claims ? null : undefined),
    },
  }
}

export const signOutUrl = async (site: Site, idToken: string | undefined): Promise<URL> => {
  const configuration = await oidcConfiguration(site)
  return client.buildEndSessionUrl(configuration, {
    post_logout_redirect_uri: site.url,
    ...(idToken ? { id_token_hint: idToken } : {}),
  })
}
