import { generateKeyPairSync, randomUUID } from 'node:crypto'
import http from 'node:http'
import { importJWK, SignJWT, type JWK } from 'jose'
import Provider from 'oidc-provider'

/**
 * Stands in for the id service, so the members service's browser tests need
 * nothing but itself: an OpenID Provider (oidc-provider's own development
 * screens: any login, any password) that knows the members client, and
 * `POST /test/claimsreviews`, which signs a ClaimsReview the way the id
 * service does and sends it to members, returning what members answered; and
 * `GET /test/asked/<client ID>`, the scopes it last asked for.
 *
 * Whatever login is typed is the account and its email address, and it says
 * what the id service would vouch for: living in Minneapolis, unless it has
 * `far` in it (San Francisco) or `nowhere` (not shared); and a verified email,
 * unless it has `unverified`.
 *
 * Run with `node e2e/mock-id.ts`; Playwright starts it.
 */

const PORT = Number(process.env.MOCK_ID_PORT ?? 3121)
const ISSUER = `http://localhost:${PORT}`
const MEMBERS = process.env.MEMBERS_URL ?? 'http://localhost:3120'
// Every members server the tests run, by its client ID; the first is sent claims reviews.
const SERVERS = { members: MEMBERS, club: process.env.CLUB_URL ?? 'http://localhost:3122' }

/** The logo members is given, named as the id service names one. */
const LOGO = '0123456789abcdef0123456789abcdef.svg'

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const jwk = { ...(privateKey.export({ format: 'jwk' }) as JWK), kid: 'mock-id', alg: 'ES256', use: 'sig' }

const provider = new Provider(ISSUER, {
  // As strict as the id service is: FAPI 2.0, for every client.
  clients: Object.entries(SERVERS).map(([id, url]) => ({
    client_id: id,
    token_endpoint_auth_method: 'private_key_jwt',
    jwks_uri: `${url}/auth/jwks`,
    redirect_uris: [`${url}/auth/callback`],
    post_logout_redirect_uris: [url],
    require_pushed_authorization_requests: true,
    dpop_bound_access_tokens: true,
    id_token_signed_response_alg: 'ES256',
  })),
  clientAuthMethods: ['private_key_jwt'],
  features: {
    fapi: { enabled: true, profile: '2.0' },
    pushedAuthorizationRequests: { enabled: true, requirePushedAuthorizationRequests: true },
  },
  // Members is on this machine, which oidc-provider would not ask.
  fetch: (url, options) => fetch(url, { headers: options?.headers, signal: options?.signal }),
  jwks: { keys: [jwk] } as never,
  cookies: { keys: ['mock-id'] },
  claims: {
    openid: ['sub'],
    email: ['email', 'email_verified'],
    profile: ['name', 'locale', 'gender', 'pronouns'],
    residential_address: ['residential_address'],
  },
  conformIdTokenClaims: false,
  // Whatever is typed as the login is the account, and its email address.
  async findAccount(_ctx, sub) {
    return {
      accountId: sub,
      async claims() {
        return {
          sub,
          // As the id service shares one nobody has proven: not at all.
          email: sub.includes('unverified') ? null : sub,
          email_verified: !sub.includes('unverified'),
          name: `Member ${sub.split('@')[0]}`,
          ...(sub.includes('haitian') ? { locale: 'ht', gender: 'female' } : {}),
          ...(sub.includes('nowhere')
            ? {}
            : {
                residential_address: sub.includes('far')
                  ? { locality: 'San Francisco', region: 'CA', postal_code: '94110', country: 'US' }
                  : { locality: 'Minneapolis', region: 'MN', postal_code: '55401', country: 'US' },
              }),
        }
      },
    }
  },
})

/** The scopes each client last asked for, which no browser carries to be read from. */
const asked = new Map<string, string>()
provider.on('pushed_authorization_request.success', (ctx, client) =>
  asked.set(client.clientId, String(ctx.oidc.params?.scope))
)
provider.on('server_error', (_ctx, error) => console.error('[mock-id]', error))

const signingKey = importJWK(jwk, 'ES256')

/** Sign and send a ClaimsReview to members, as the id service would. */
const sendReview = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  let body = ''
  for await (const chunk of req) body += chunk
  const { subject, client = { id: 'events', name: 'Events' }, purpose = 'Release' } = JSON.parse(body)
  const uid = randomUUID()
  const token = await new SignJWT({ scope: 'membership' })
    .setProtectedHeader({ alg: 'ES256', kid: jwk.kid, typ: 'fg-claims-review+jwt' })
    .setIssuer(ISSUER)
    .setAudience('members')
    .setSubject(subject)
    .setJti(uid)
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(await signingKey)
  const answer = await fetch(`${MEMBERS}/api/v1alpha1/claimsreviews`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${token}` },
    body: JSON.stringify({
      apiVersion: 'id.fairgarden.org/v1alpha1',
      kind: 'ClaimsReview',
      request: { uid, purpose, subject, client, scopes: ['membership'], claims: ['membership'] },
    }),
  })
  res.setHeader('content-type', 'application/json')
  res.end(JSON.stringify({ status: answer.status, uid, body: await answer.json() }))
}

const callback = provider.callback()

http
  .createServer((req, res) => {
    if (req.method === 'POST' && req.url === '/test/claimsreviews') {
      sendReview(req, res).catch((error: unknown) => {
        res.statusCode = 500
        res.end(String(error))
      })
      return
    }
    if (req.url === '/health') return res.end('ok')
    if (req.url?.startsWith('/test/asked/')) return res.end(asked.get(req.url.slice('/test/asked/'.length)))
    // What members goes by on this site, as the id service keeps it for every app.
    if (Object.keys(SERVERS).some((id) => req.url === `/api/v1alpha1/brands/${id}`)) {
      res.setHeader('content-type', 'application/json')
      const light = { url: `${ISSUER}/brand/${LOGO}`, width: 40, height: 40 }
      return res.end(JSON.stringify({ kind: 'Brand', spec: { displayName: 'Nobody Asked', logo: { light, dark: null } } }))
    }
    if (req.url === `/brand/${LOGO}`) {
      res.setHeader('content-type', 'image/svg+xml')
      res.setHeader('cache-control', 'public, max-age=31536000, immutable')
      return res.end('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40"><circle cx="20" cy="20" r="18"/></svg>')
    }
    callback(req, res)
  })
  .listen(PORT, () => console.info(`[mock-id] on ${ISSUER}, for ${Object.values(SERVERS).join(', ')}`))
