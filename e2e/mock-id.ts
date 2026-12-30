import { createHash, generateKeyPairSync, randomUUID } from 'node:crypto'
import http from 'node:http'
import { createRemoteJWKSet, decodeJwt, importJWK, jwtVerify, SignJWT, type JWK, type JWTPayload } from 'jose'
import Provider from 'oidc-provider'
import { sendEvent, type SecurityEvent } from '@fairgarden/policy/signals'
import { keepsPositions, type Held } from '../test/helpers/positions.ts'
import { mockProcedure } from './mock-procedure.ts'

/**
 * Stands in for the id service, so the members service's browser tests need
 * nothing but itself: an OpenID Provider (oidc-provider's own development
 * screens: any login, any password) that knows the members client, and
 * `POST /test/claimsreviews`, which signs a ClaimsReview the way the id
 * service does and sends it to members, returning what members answered; and
 * `GET /test/asked/<client ID>`, the scopes it last asked for; and `POST
 * /test/shares`, the name somebody prefers, from their next sign-in on, and
 * whether they have a username of it, and
 * what they would tick when they are asked what Members may show. It takes an
 * invitation as the id service does, and `GET /test/invited` is who was; `GET
 * /test/told` is who procedure was told to have sign in again. It takes the
 * word of each service that somebody joins there, and `GET /test/joining` is
 * who does, at which; with `unheard` in the login it answers with an error.
 * `POST /test/event` has it say what happened to somebody since, as the id
 * service does: `{ sub, kind, to }`, with the `claims` that are others now. A
 * sign-in that ended is the last of theirs.
 * It cannot be reached by whoever signs in for a page with `away` in its query.
 * Procedure is under `/procedure`: see `mock-procedure.ts`. The service that
 * holds the meetings is under `/meetings`, as far as its keys go, and takes
 * whatever event it is told; `POST
 * /test/decided` has it tell the garden what one of them decided about a
 * committee, or, with an `action`, what else one did; and `POST /test/actions`
 * has it ask what a meeting of a `body` can have the garden do. Both return
 * what it was answered.
 *
 * It keeps who holds which position for the sites that are being set up, and
 * `POST /test/positions` has it say that somebody holds others: `{ to, account,
 * held }`. To the other sites it is of a release before there were any, so
 * whatever a test makes a member there stays that.
 *
 * Whatever login is typed is the account and its email address, and it says
 * what the id service would vouch for: a verified email, unless it has
 * `unverified` in it. One with `organizer` in it opened the site, until
 * somebody there is invited.
 *
 * Run with `node e2e/mock-id.ts`; Playwright starts it.
 */

const PORT = Number(process.env.MOCK_ID_PORT ?? 3121)
const ISSUER = `http://localhost:${PORT}`
const MEMBERS = process.env.MEMBERS_URL ?? 'http://localhost:3120'
// Every members server the tests run, by its client ID; the first is sent claims reviews.
const SERVERS = { members: MEMBERS, garden: process.env.GARDEN_URL ?? 'http://localhost:3122', starting: process.env.STARTING_URL ?? 'http://localhost:3123', helped: process.env.HELPED_URL ?? 'http://localhost:3124' }

/** The logo members is given, named as the id service names one. */
const LOGO = '0123456789abcdef0123456789abcdef.svg'

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const jwk = { ...(privateKey.export({ format: 'jwk' }) as JWK), kid: 'mock-id', alg: 'ES256', use: 'sig' }

/** Who was invited, and where to. */
const invited: { email: string; url: string; locale?: string }[] = []

/** What Members may show the other members of somebody. */
interface Shown {
  email_shown?: string
  phone_number_shown?: string
}
/** What somebody would tell the id service, by their login: see `POST /test/shares`. */
interface Shares extends Shown {
  /** The name they prefer. */
  nickname?: string
  /** Whether they have a username: from the first, or once a service has said that they join. An account from before there were any has none until its owner is next there, and neither has somebody whose name is taken. */
  username?: boolean | 'once joining'
}
const shares = new Map<string, Shares>()
/** What they share now that is something else than all of that says; and the last sign-in of each. */
const changed = new Map<string, Record<string, string | boolean | null>>()
const lastSignIn = new Map<string, string>()

/** Everybody who has ever had a username, by it: it is never anybody else's again. */
const usernames = new Map<string, string>()
/** Who joins somewhere, in the order that was said: each service says it once. */
const joining: { client: string; subject: string }[] = []
/** The one somebody has now, made from the name they prefer: never typed, and not told of the earlier ones, nor of why there is none. */
const usernameOf = (sub: string): string | undefined => {
  const { nickname, username: has } = shares.get(sub) ?? {}
  if (!nickname || !has || (has === 'once joining' && !joining.some(({ subject }) => subject === sub))) return undefined
  const made = nickname
    .toLowerCase()
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replace(/['’.]/g, '')
    .trim()
    .replace(/[^\p{L}\p{M}]+/gu, '-')
  if (!usernames.has(made)) usernames.set(made, sub)
  return usernames.get(made) === sub ? made : undefined
}
/** What they have allowed: only ever asked in the request of its own, for these two scopes alone, and kept from then on for each sign-in to bring. */
const allowed = new Map<string, Shown>()
const SHOWN = 'email_shown phone_shown'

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
    openid: ['sub', 'organizer'],
    email: ['email', 'email_verified'],
    profile: ['name', 'nickname', 'preferred_username', 'locale', 'gender', 'pronouns'],
    // To show to the other people who use the service, which the ones above do not say.
    email_shown: ['email_shown'],
    phone_shown: ['phone_number_shown'],
  },
  conformIdTokenClaims: false,
  // An ordinary request that has the two unanswered does not ask about them, and gets what was allowed before.
  async loadExistingGrant(ctx) {
    const { client, result, session, account } = ctx.oidc
    const grantId = result?.consent?.grantId ?? session?.grantIdFor(client!.clientId)
    const grant = (grantId && (await ctx.oidc.provider.Grant.find(grantId))) || new ctx.oidc.provider.Grant({ clientId: client!.clientId, accountId: account!.accountId })
    grant.addOIDCScope(SHOWN)
    await grant.save()
    return grant
  },
  // Whatever is typed as the login is the account, and its email address.
  async findAccount(ctx, sub) {
    const at = SERVERS[ctx.oidc?.client?.clientId as keyof typeof SERVERS]
    return {
      accountId: sub,
      async claims() {
        return {
          sub,
          // As the id service shares one nobody has proven: not at all.
          email: sub.includes('unverified') ? null : sub,
          email_verified: !sub.includes('unverified'),
          // The name they go by: what they prefer, or else their legal one.
          name: shares.get(sub)?.nickname ?? `Member ${sub.split('@')[0]}`,
          nickname: shares.get(sub)?.nickname,
          preferred_username: usernameOf(sub),
          ...allowed.get(sub),
          ...(sub.includes('organizer') && !invited.some(({ url }) => url === at) ? { organizer: true } : {}),
          ...(sub.includes('haitian') ? { locale: 'ht', gender: 'female' } : {}),
          ...changed.get(sub),
        }
      },
    }
  },
})

// As the id service does, it says in every ID token which sign-in that is from: oidc-provider, only to a client that asks.
provider.Client.prototype.includeSid = () => true
provider.on('grant.success', ({ oidc }) => {
  const { accountId, sid } = oidc.entities.AuthorizationCode ?? {}
  if (accountId && sid) lastSignIn.set(accountId, sid)
})

// That it cannot be reached, for one test and none of those beside it: by the page somebody signs in for, which their `state` has.
provider.use(async (ctx, next) => {
  await next()
  const { state = '' } = (ctx.oidc?.params ?? {}) as { state?: string }
  if (ctx.path === '/request' && Buffer.from(state.split('.')[1] ?? '', 'base64url').toString().includes('away')) Object.assign(ctx, { status: 503, body: {} })
})

// What they tick on that page is what `POST /test/shares` said they would. Calling it off changes nothing.
provider.on('authorization.success', (ctx) => {
  const { accountId } = ctx.oidc.session ?? {}
  if (!accountId || ctx.oidc.params?.scope !== `openid ${SHOWN}`) return
  const { email_shown, phone_number_shown } = shares.get(accountId) ?? {}
  allowed.set(accountId, { email_shown, phone_number_shown })
})

/** The scopes each client last asked for, which no browser carries to be read from. */
const asked = new Map<string, string>()
provider.on('pushed_authorization_request.success', (ctx, client) =>
  asked.set(client.clientId, String(ctx.oidc.params?.scope))
)
provider.on('server_error', (_ctx, error) => console.error('[mock-id]', error))

const signingKey = importJWK(jwk, 'ES256')

const bodyOf = async (req: http.IncomingMessage) => {
  let body = ''
  for await (const chunk of req) body += chunk
  return JSON.parse(body)
}

/** Take an invitation from a service of one of the sites, as the id service would. */
const takeInvitation = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const { spec } = await bodyOf(req)
  const [id, url] = Object.entries(SERVERS).find(([, server]) => server === spec.url)!
  await jwtVerify(String(req.headers.authorization).replace('Bearer ', ''), createRemoteJWKSet(new URL(`${url}/auth/jwks`)), {
    issuer: id,
    audience: ISSUER,
    typ: 'fg-invitation+jwt',
    subject: spec.email,
  })
  if (spec.email.includes('bounces')) res.statusCode = 502
  else {
    invited.push(spec)
    res.statusCode = 201
  }
  res.end('{}')
}

/** Take a service's word that somebody joins there, as the id service would, and answer with their username. */
const takeJoining = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const { kind, spec } = await bodyOf(req)
  const token = String(req.headers.authorization).replace('Bearer ', '')
  const client = String(decodeJwt(token).iss)
  await jwtVerify(token, createRemoteJWKSet(new URL(`${SERVERS[client as keyof typeof SERVERS]}/auth/jwks`)), { issuer: client, audience: ISSUER, typ: 'fg-username+jwt', subject: spec.subject })
  res.setHeader('content-type', 'application/json')
  if (kind !== 'Username' || spec.subject.includes('unheard')) {
    res.statusCode = 503
    res.end(JSON.stringify({ kind: 'Status', status: 'Failure', message: 'Not now' }))
    return
  }
  joining.push({ client, subject: spec.subject })
  res.end(JSON.stringify({ kind, spec, status: { username: usernameOf(spec.subject) ?? null } }))
}

/** Who holds which position, on the sites that it keeps that for. Whoever has an address is the account that is called so. */
const positions = { starting: keepsPositions(), helped: keepsPositions() }
for (const kept of Object.values(positions)) kept.accountOf = (email) => email

/** Take, or say, who holds which position, once it is known which service that is. */
const takePositions = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const token = String(req.headers.authorization).replace('Bearer ', '')
  const client = String(decodeJwt(token).iss)
  const typ = req.url!.endsWith('positionreviews') ? 'fg-position+jwt' : 'fg-founding+jwt'
  await jwtVerify(token, createRemoteJWKSet(new URL(`${SERVERS[client as keyof typeof SERVERS]}/auth/jwks`)), { issuer: client, audience: ISSUER, typ, subject: client })
  const body = JSON.stringify(await bodyOf(req))
  const answer = await positions[client as keyof typeof positions]?.answer(req.url!, { body })
  res.setHeader('content-type', 'application/json')
  res.statusCode = answer?.status ?? 404
  res.end(answer ? await answer.text() : '{}')
}

/** Have somebody hold these positions and no others, and say so. */
const givePositions = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const { to, account, held } = (await bodyOf(req)) as { to: keyof typeof positions; account: string; held: Omit<Held, 'account'>[] }
  positions[to].held = [...positions[to].held.filter((one) => one.account !== account), ...held.map((one) => ({ ...one, account }))]
  await sendEvent({ issuer: ISSUER, key: jwk, to: SERVERS[to] }, { sub: account, at: new Date(), jti: randomUUID(), kind: 'claims-changed', claims: { positions: held.length } })
  res.end(JSON.stringify(positions[to].founded))
}

/** Sign and send a ClaimsReview to members, as the id service would. */
const sendReview = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const { subject, client = { id: 'events', name: 'Events' }, purpose = 'Release', to = 'members' } = await bodyOf(req)
  const uid = randomUUID()
  const token = await new SignJWT({ scope: 'membership' })
    .setProtectedHeader({ alg: 'ES256', kid: jwk.kid, typ: 'fg-claims-review+jwt' })
    .setIssuer(ISSUER)
    .setAudience(to)
    .setSubject(subject)
    .setJti(uid)
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(await signingKey)
  const answer = await fetch(`${SERVERS[to as keyof typeof SERVERS]}/api/v1alpha1/claimsreviews`, {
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

/** Say what happened to somebody, to one of the services. */
const say = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const { sub, kind, claims = {}, to = 'members' } = (await bodyOf(req)) as { sub: string; kind: SecurityEvent['kind']; claims?: Record<string, string | boolean | null>; to?: keyof typeof SERVERS }
  if (kind === 'claims-changed') changed.set(sub, { ...changed.get(sub), ...claims })
  const happened = { sub, at: new Date(), jti: randomUUID() }
  await sendEvent(
    { issuer: ISSUER, key: jwk, to: SERVERS[to] },
    kind === 'claims-changed' ? { ...happened, kind, claims } : kind === 'sign-in-ended' ? { ...happened, kind, sid: lastSignIn.get(sub)! } : { ...happened, kind }
  )
  res.end('said')
}

const { privateKey: meetingsKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
const meetingsJwk = { ...(meetingsKey.export({ format: 'jwk' }) as JWK), kid: 'meetings', alg: 'ES256', use: 'sig' }
const MEETINGS = `${ISSUER}/meetings`

/** Send the garden something as the service that holds the meetings does, signed by it, and hand on what it answers. */
const askGarden = async (res: http.ServerResponse, path: string, typ: string, claims: JWTPayload, text?: string) => {
  const token = await new SignJWT({ ...claims, digest: createHash('sha256').update(text ?? path).digest('base64url') })
    .setProtectedHeader({ alg: 'ES256', kid: meetingsJwk.kid, typ })
    .setIssuer(MEETINGS)
    .setAudience(SERVERS.garden)
    .setIssuedAt()
    .setExpirationTime('60s')
    .sign(meetingsKey)
  const answer = await fetch(`${SERVERS.garden}/api/v1alpha1/${path}`, { headers: { authorization: `Bearer ${token}`, ...(text === undefined ? {} : { 'content-type': 'application/json' }) }, ...(text === undefined ? {} : { method: 'POST', body: text }) })
  res.setHeader('content-type', 'application/json')
  res.statusCode = answer.status
  res.end(await answer.text())
}

/** Tell the garden what a meeting decided. */
const tellDecided = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  const spec = await bodyOf(req)
  const isAction = 'action' in spec
  const text = JSON.stringify({ apiVersion: 'members.fairgarden.org/v1alpha1', kind: isAction ? 'MeetingResult' : 'CommitteeResult', spec: { ...spec, meeting: { ...spec.meeting, url: `${MEETINGS}/meetings/k7m2qp` } } })
  await askGarden(res, isAction ? 'meetingresults' : 'committeeresults', isAction ? 'fg-action+jwt' : 'fg-committee+jwt', isAction ? { sub: spec.uid } : {}, text)
}
const askActions = async (req: http.IncomingMessage, res: http.ServerResponse) => askGarden(res, 'meetingactions', 'fg-action+jwt', { body: (await bodyOf(req)).body })

/** Who procedure was told to have sign in again. That it checks who says so is procedure's own to test. */
const told: string[] = []
const takeEvent = async (req: http.IncomingMessage, res: http.ServerResponse) => {
  let body = ''
  for await (const chunk of req) body += chunk
  told.push((decodeJwt(body).sub_id as { sub: string }).sub)
  res.statusCode = 202
  res.end()
}

const callback = provider.callback()
const procedure = mockProcedure(`${ISSUER}/procedure`, SERVERS.garden)

http
  // A connection that is let go just as a test asks again is an error there.
  .createServer({ keepAliveTimeout: 30 * 60_000 }, (req, res) => {
    const taking = req.method === 'POST' ? ({ '/test/event': say, '/test/decided': tellDecided, '/test/actions': askActions, '/test/claimsreviews': sendReview, '/api/v1alpha1/invitations': takeInvitation, '/api/v1alpha1/usernames': takeJoining, '/api/v1alpha1/positionreviews': takePositions, '/api/v1alpha1/foundingpositions': takePositions, '/test/positions': givePositions } as const)[req.url as '/test/claimsreviews'] : undefined
    if (taking) {
      taking(req, res).catch((error: unknown) => {
        res.statusCode = 500
        res.end(String(error))
      })
      return
    }
    if (req.method === 'POST' && req.url === '/test/shares') {
      void bodyOf(req).then(({ login, ...said }: Shares & { login: string }) => {
        shares.set(login, said)
        res.end()
      })
      return
    }
    if (req.method === 'POST' && req.url === '/procedure/api/v1alpha1/securityevents') {
      takeEvent(req, res)
      return
    }
    if (req.method === 'POST' && req.url === '/meetings/api/v1alpha1/securityevents') {
      res.statusCode = 202
      return res.end()
    }
    if (procedure(req, res)) return
    if (req.url === '/health') return res.end('ok')
    if (req.url === '/meetings/auth/jwks') {
      res.setHeader('content-type', 'application/json')
      return res.end(JSON.stringify({ keys: [{ ...meetingsJwk, d: undefined }] }))
    }
    if (req.url === '/test/invited') return res.end(JSON.stringify(invited))
    if (req.url === '/test/joining') return res.end(JSON.stringify(joining))
    if (req.url === '/test/told') return res.end(JSON.stringify(told))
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
