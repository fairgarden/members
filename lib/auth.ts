import { importJWK } from 'jose'
import * as client from 'openid-client'
import { signingKey } from './client-keys.ts'
import { getConfig } from './config.ts'
import { withoutValues } from './log.ts'
import type { Flow } from './session.ts'
import { hasShown, scopesFor, shownScopes, textIn, toldIn } from './shared.ts'
import type { Site } from './site.ts'

/**
 * Signing in with the id service, as FAPI 2.0 has every client do it: what is
 * asked for goes ahead of the browser (PAR), signed for with a key only
 * members has; and the code that comes back is exchanged with proof of holding
 * another (DPoP), PKCE as ever besides. Nothing the browser carries is of use
 * to anyone else, and members shares no secret with the id service.
 *
 * It asks for who somebody is, how to write to them, and what of how to reach
 * them they would show the other members: see `shared.ts`. Each site signs in
 * with the id service's issuer for its own tenant, with that site's keys.
 */

/** How long what an id service says of itself is gone by: another release of it has other claims to say. */
const ASK_AGAIN_MS = 10 * 60_000
const discovered = new Map<string, { at: number; metadata: Promise<client.ServerMetadata> }>()

/** An http issuer is only ever local development. */
const locally = (issuer: string) => (issuer.startsWith('http:') ? [client.allowInsecureRequests] : [])

/** What a site's id service says of itself. */
export const serverMetadata = ({ issuer }: Pick<Site, 'issuer'>): Promise<client.ServerMetadata> => {
  const known = discovered.get(issuer)
  if (known && Date.now() - known.at < ASK_AGAIN_MS) return known.metadata
  // A preview can be asked for any number of tenants.
  if (discovered.size > 200) discovered.clear()
  const metadata = client
    .discovery(new URL(issuer), getConfig().clientId, undefined, undefined, { execute: locally(issuer) })
    .then((configuration) => configuration.serverMetadata())
    .catch((error: unknown) => {
      // It does not answer now: what it said last is more than nothing.
      if (known) return known.metadata
      discovered.delete(issuer)
      throw error
    })
  discovered.set(issuer, { at: Date.now(), metadata })
  return metadata
}

/** Members as a client of a site's id service; `key` for asking it for anything. */
const configurationFor = async (site: Site, key?: client.ClientAuth): Promise<client.Configuration> => {
  const configuration = new client.Configuration(await serverMetadata(site), getConfig().clientId, undefined, key)
  for (const allow of locally(site.issuer)) allow(configuration)
  return configuration
}

const signed = async (site: Site): Promise<client.Configuration> => {
  // First, so that a key is only ever made for a site its id service answers for.
  await serverMetadata(site)
  const jwk = await signingKey(site.tenant)
  const key = (await importJWK(jwk, jwk.alg)) as CryptoKey
  return configurationFor(site, client.PrivateKeyJwt({ key, kid: jwk.kid }))
}

const callbackUrl = (site: Site) => `${site.url}/auth/callback`

/** Where to send the browser for something of the id service's, and what to remember until it is back. */
const begin = async (site: Site, { scope, prompt, ...going }: { scope: string[]; prompt?: 'consent' } & Pick<Flow, 'returnTo' | 'asks' | 'locale' | 'met'>): Promise<{ url: URL; flow: Omit<Flow, 'tenant'> }> => {
  const configuration = await signed(site)
  const verifier = client.randomPKCECodeVerifier()
  const flow: Omit<Flow, 'tenant'> = { verifier, state: client.randomState(), nonce: client.randomNonce(), scope, ...going }
  const url = await client.buildAuthorizationUrlWithPAR(configuration, {
    redirect_uri: callbackUrl(site),
    scope: scope.join(' '),
    ...(prompt ? { prompt } : {}),
    code_challenge: await client.calculatePKCECodeChallenge(verifier),
    code_challenge_method: 'S256',
    state: flow.state,
    nonce: flow.nonce,
  })
  return { url, flow }
}

/** What the id service says, or that it took longer than this. */
const within = async <T>(ms: number, asked: Promise<T>): Promise<T> => {
  let stop = () => {}
  const late = new Promise<never>((_, reject) => {
    const timer = setTimeout(() => reject(new Error(`The id service said nothing for ${ms / 1000} seconds`)), ms)
    stop = () => clearTimeout(timer)
  })
  try {
    return await Promise.race([asked, late])
  } finally {
    stop()
  }
}

/** How long somebody waits to be sent to the id service, and a page to hear what it can do. */
const LONGEST_WAIT_MS = 10_000
const SOON_MS = 2000
/** After a page has waited for nothing, none does again until then: it is still asked, and whoever comes once it has said is told. */
const NEXT_WAIT_MS = 60_000
const waitsAgain = new Map<string, number>()

/** Whether a site's id service can ask what to show the other members. Where it cannot say soon, not now. */
export const canShow = async (site: Pick<Site, 'issuer'>): Promise<boolean> => {
  const { issuer } = site
  try {
    const { scopes_supported } = await within(Date.now() < (waitsAgain.get(issuer) ?? 0) ? 0 : SOON_MS, serverMetadata(site))
    return hasShown(scopes_supported)
  } catch {
    if (Date.now() >= (waitsAgain.get(issuer) ?? 0)) {
      if (waitsAgain.size > 200) waitsAgain.clear()
      waitsAgain.set(issuer, Date.now() + NEXT_WAIT_MS)
    }
    return false
  }
}

/** The same for asking them that alone, in a request of its own; nothing where the id service does not know the question. It throws where that cannot be reached. */
export const beginShowing = async (site: Site, going: Pick<Flow, 'returnTo' | 'locale'>) =>
  within(
    LONGEST_WAIT_MS,
    (async () => {
      const { scopes_supported } = await serverMetadata(site)
      return hasShown(scopes_supported) ? begin(site, { scope: shownScopes(scopes_supported), prompt: 'consent', asks: 'shown', ...going }) : undefined
    })()
  )

/**
 * Where to send the browser to sign in, and what to remember until it is
 * back. `consent` asks the person again what to share, for when they
 * declined something joining needs. `met` is whom they say they met, by the
 * address on that member's tag. It throws where the id service cannot be
 * reached.
 */
export const beginSignIn = async (site: Site, returnTo: string, { consent = false, met }: { consent?: boolean } & Pick<Flow, 'met'> = {}) =>
  within(
    LONGEST_WAIT_MS,
    (async () => begin(site, { scope: scopesFor((await serverMetadata(site)).scopes_supported), prompt: consent ? 'consent' : undefined, returnTo, ...(met ? { met } : {}) }))()
  )

/**
 * How far the clock of the id service can be ahead of this one: as far as for
 * what it tells of (`receiveEvent`). Whoever came with an ID token from
 * later than that would have a session, and what is known of them, that
 * nothing ends or changes until that moment is here. The library looks at how
 * old a token is, and not at this.
 */
const CLOCKS_APART_S = 60

/** Exchange the code the id service sent back for what it says of whoever was there, and which of its ID tokens says it. */
const complete = async (site: Site, search: string, flow: Flow) => {
  const configuration = await signed(site)
  // Rebuilt from the site's URL, so the redirect URI matches exactly
  // whatever proxy the request came through.
  const current = new URL(`${callbackUrl(site)}${search}`)
  const tokens = await client.authorizationCodeGrant(
    configuration,
    current,
    { pkceCodeVerifier: flow.verifier, expectedState: flow.state, expectedNonce: flow.nonce, idTokenExpected: true },
    undefined,
    // Members only wants to know who it is, which the ID token says: the
    // access token is let go, and with it the key it was issued to.
    { DPoP: client.getDPoPHandle(configuration, await client.randomDPoPKeyPair('ES256')) }
  )
  const claims = tokens.claims()!
  // Whoever runs this reads it in the log; whoever was signing in, that it did not work.
  if (claims.iat > Date.now() / 1000 + CLOCKS_APART_S) throw new Error(`The clock of the id service is more than ${CLOCKS_APART_S} seconds ahead of this one, so nobody can sign in: one of the two is wrong`)
  const { scopes_supported: scopes, claims_supported: supported } = configuration.serverMetadata()
  // One of the release before did not write down what it asked for.
  const asked = flow.scope ?? (flow.asks === 'shown' ? shownScopes(scopes) : scopesFor(scopes))
  return { claims, idToken: tokens.id_token!, came: { sub: claims.sub, sid: textIn(claims.sid), toldAt: claims.iat * 1000 }, told: toldIn(claims, { asked, supported }) }
}

/** Who it was that said what to show, and what: the way back from `beginShowing`, which is not a sign-in and says no more. */
export const completeShowing = async (site: Site, search: string, flow: Flow) => {
  const { came, told } = await complete(site, search, flow)
  const { shownEmail, shownPhone } = told
  return { came, told: { shownEmail, shownPhone } }
}

/**
 * Who signed in, by the code the id service sent back, and how to address
 * them, which is for the browser to go by rather than for the session.
 */
export const completeSignIn = async (site: Site, search: string, flow: Flow) => {
  const { claims, idToken, came, told } = await complete(site, search, flow)
  return {
    /** They opened the site, and nobody has said yet who its members are. */
    organizer: claims.organizer === true,
    came,
    told,
    idToken,
    preferences: {
      locale: textIn(claims.locale),
      // With their profile shared there are always pronouns, so a gender
      // missing beside them is one they keep to themselves, which is null.
      // With neither, they did not share any of it, and this says nothing.
      gender: textIn(claims.gender) ?? ('pronouns' in claims ? null : undefined),
    },
  }
}

/** Where somebody is signed out of the id service as well; or undefined, where nobody knows where that is just now. */
export const signOutUrl = async (site: Site, idToken: string | undefined): Promise<string | undefined> => {
  try {
    const configuration = await within(LONGEST_WAIT_MS, configurationFor(site))
    return client.buildEndSessionUrl(configuration, {
      post_logout_redirect_uri: site.url,
      ...(idToken ? { id_token_hint: idToken } : {}),
    }).href
  } catch (error) {
    console.error('[members] somebody is signed out here, and not of the id service', withoutValues(error))
    return undefined
  }
}
