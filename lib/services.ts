import { createHash } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify, type JWTPayload } from 'jose'
import { atMost, claimedIssuer, KEYS_PATH, TooLargeError } from '@fairgarden/policy/delivery'
import { env, ID_PACKAGE, mountedApps, publicUrl, trimSlash } from './config.ts'
import { appUrl, deliveryUrl, procedureUrl, resolveSite, type Site } from './site.ts'
import { unwritableIn } from './writable.ts'

/**
 * The other services of a site that ask this one something of its members, and
 * how each proves which it is.
 *
 * Which there are is for whoever deploys this to say: those a monolith mounts
 * beside it that sign in with the id service, procedure and delivery where they
 * are said to be, and any that `FG_MEMBERS_SERVICE_<NAME>_URL` names. A service signs what it asks with the
 * key it signs in to the id service with, whose other half it publishes at
 * `/auth/jwks`: none shares a secret with this one. What it signed is good for
 * this site and these very words, for two minutes. Asked twice it is answered
 * twice, as nothing comes of it; and what is told twice changes nothing the
 * second time.
 *
 * That a service is one of the site's lets it ask nothing. Whom something is
 * told is said where it is told: see `askedBy`.
 */

export interface Service {
  /** `meetings`: what it is called to the id service. */
  name: string
  /** Its URL for this site, which is who signs. */
  url: string
}

const OWN_PACKAGE = '@fairgarden/members'
const NAMED = /^FG_MEMBERS_SERVICE_([A-Z0-9_]+)_URL$/

const variableOf = (name: string) => name.toUpperCase().replaceAll('-', '_')

export const servicesOf = (site: Site, source: Record<string, string | undefined> = process.env): Service[] => {
  const found = new Map<string, Service>()
  for (const [pkg, app] of Object.entries(mountedApps())) {
    const client = app.fairgarden?.idClient
    if (!client || pkg === ID_PACKAGE || pkg === OWN_PACKAGE) continue
    const name = client.clientId ?? app.mount.replace(/^\//, '')
    if (!name) continue
    const url = site.single ? `${trimSlash(env(`FG_${variableOf(name)}_URL`) ?? publicUrl())}${app.mount}` : appUrl(site, app.mount, app.tenant === true)
    found.set(name, { name, url })
  }
  for (const [name, url] of [['procedure', procedureUrl(site)], ['delivery', deliveryUrl(site)]] as const) if (url) found.set(name, { name, url })
  for (const [variable, value] of Object.entries(source)) {
    const name = NAMED.exec(variable)?.[1]?.toLowerCase().replaceAll('_', '-')
    if (!name || !value?.trim()) continue
    const url = trimSlash(value.trim().replaceAll('{tenant}', site.tenant))
    if (URL.canParse(url)) found.set(name, { name, url })
    else console.warn(`[members] ${variable} is not a whole URL: nothing ${name} asks is answered.`)
  }
  return [...found.values()]
}

const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>()
const keysOf = ({ url }: Service) => {
  const known = keys.get(url)
  if (known) return known
  if (keys.size > 200) keys.clear()
  const found = createRemoteJWKSet(new URL(`${url}${KEYS_PATH}`), { cacheMaxAge: 60_000 })
  keys.set(url, found)
  return found
}

const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const failure = (code: number, reason: string, message: string) => answer(code, { apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message })

/** What was asked for, and is not done: why, in a word that a service can go by, and in words for people. Thrown where it is found out, it takes back what was done until then. */
export class Refusal extends Error {
  readonly code: number
  readonly reason: string

  constructor(code: 403 | 404 | 409 | 422 | 503, reason: string, message: string) {
    super(message)
    this.code = code
    this.reason = reason
  }
}

/** The accounts of a large organization, twice over. */
const MOST_BYTES = 1024 * 1024

/** What a service signed: which one it is, what its token says, and the body it goes with, or the address where there is none. */
interface Signed {
  service: Service
  claims: JWTPayload
  text: string
}

/** Which service a request is from, and what of it that service signed: its body, or the `address` that it asks for. Undefined for anybody else. */
const readSigned = async (site: Site, request: Request, typ: string, address?: string): Promise<Signed | undefined> => {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  const issuer = claimedIssuer(request)
  const service = servicesOf(site).find(({ url }) => url === issuer)
  if (!token || !service) return undefined
  const text = address ?? (await atMost(request, MOST_BYTES).text())
  let payload: JWTPayload
  try {
    ;({ payload } = await jwtVerify(token, keysOf(service), { issuer: service.url, audience: site.url, typ, maxTokenAge: '2m', clockTolerance: 5, requiredClaims: ['exp', 'digest'] }))
  } catch {
    return undefined
  }
  return payload.digest === createHash('sha256').update(text).digest('base64url') ? { service, claims: payload, text } : undefined
}

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)

export const VERSION = 'members.fairgarden.org/v1alpha1'

/** Of a kind that is asked for with a `spec`, and answered with a `status`: how it is read, or what is wrong with it; and what is said to it. */
export interface Review<Spec> {
  kind: string
  /** What the header of its token says, so that one for anything else is of no use here. */
  typ: string
  /** The services that may ask, by what the id service calls them. */
  from: readonly string[]
  read: (spec: Record<string, unknown>, service: Service) => Spec | string
  /** What the `sub` of its token is, where that has to be so. */
  about?: (spec: Spec) => string
  /** It throws a `Refusal` where it can't be done. */
  review: (site: Site, spec: Spec, service: Service) => Promise<object>
}

/** What another service of the site signed, for one of those that something is for; or what anybody else is answered. */
const signedBy = async (request: Request, segment: unknown, { kind, typ, from }: Pick<Review<object>, 'kind' | 'typ' | 'from'>, address?: string): Promise<(Signed & { site: Site }) | Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  try {
    const signed = await readSigned(site, request, typ, address)
    if (!signed) return failure(401, 'Unauthorized', `Sign the request with the key that you sign in to the id service with, for this site and this ${address === undefined ? 'body' : 'address'}.`)
    return from.includes(signed.service.name) ? { ...signed, site } : failure(403, 'Forbidden', `A ${kind} is for ${from.join(' and ')} alone.`)
  } catch (error) {
    if (error instanceof TooLargeError) return failure(413, 'RequestEntityTooLarge', error.message)
    throw error
  }
}

/** What comes of it, or why nothing does. */
const orRefusal = async (work: () => Promise<Response>): Promise<Response> => {
  try {
    return await work()
  } catch (error) {
    if (error instanceof Refusal) return failure(error.code, error.reason, error.message)
    throw error
  }
}

/** A list that another service asks for, by an address and what its token says besides: nothing of what is asked about is in the address. */
export interface Listed<About> extends Pick<Review<object>, 'typ' | 'from'> {
  kind: string
  /** What comes after `/api/v1alpha1/`. */
  path: string
  /** What its token says it is about, or what is wrong with that. */
  read: (claims: JWTPayload) => { about: About } | string
  /** It throws a `Refusal` where it can't be told. */
  list: (site: Site, about: About) => Promise<object[]>
}

export const listedFor = async <About>(request: Request, segment: unknown, { path, read, list, ...what }: Listed<About>): Promise<Response> => {
  const signed = await signedBy(request, segment, what, path + new URL(request.url).search)
  if (signed instanceof Response) return signed
  const asked = read(signed.claims)
  if (typeof asked === 'string') return failure(422, 'Invalid', asked)
  return orRefusal(async () => answer(200, { apiVersion: VERSION, kind: what.kind, metadata: {}, items: await list(signed.site, asked.about) }))
}

/** What another service of the site asks, answered to one of those it is for, and to nobody else. */
export const askedBy = async <Spec extends object>(request: Request, segment: unknown, { kind, typ, from, read, about, review }: Review<Spec>): Promise<Response> => {
  const signed = await signedBy(request, segment, { kind, typ, from })
  if (signed instanceof Response) return signed
  const { site, service, claims, text } = signed

  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return failure(422, 'Invalid', `Send a ${kind} as JSON.`)
  }
  if (!isObject(body) || body.apiVersion !== VERSION || body.kind !== kind || !isObject(body.spec)) return failure(422, 'Invalid', `Send a ${VERSION} ${kind} with a spec.`)
  const unwritable = unwritableIn(body.spec, 'spec')
  if (unwritable) return failure(422, 'Invalid', `${unwritable} has a character that no text has.`)
  const spec = read(body.spec, service)
  if (typeof spec === 'string') return failure(422, 'Invalid', spec)
  if (about && claims.sub !== about(spec)) return failure(403, 'Forbidden', 'The token is about something else than the request: its `sub` is what the decision goes by.')
  return orRefusal(async () => answer(200, { apiVersion: VERSION, kind, spec, status: await review(site, spec, service) }))
}
