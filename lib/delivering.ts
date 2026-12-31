import { createHash, randomUUID } from 'node:crypto'
import { importJWK, SignJWT } from 'jose'
import { SIGNED_LASTS_DAYS, signingKey } from './client-keys.ts'
import type { Site } from './site.ts'

/**
 * Having something sent by the service that delivers for all of them. This one
 * says whose account it is for, and never where that is: it signs that it
 * writes to them, which the id service asks to see before it tells that service
 * their address, and nobody else.
 *
 * Whoever looks after deliveries can read what was sent. So an email says no
 * more than they may know, and leads to a page for the rest.
 */

const VERSION = 'delivery.fairgarden.org/v1alpha1'
const REQUEST_TYPE = 'fg-delivery+jwt'
const WRITER_TYPE = 'fg-recipient+jwt'
/** It answers once the mail server has. */
const PATIENCE_MS = 20_000
/** What it says of a request that would be no better another time. */
const NEVER = new Set([400, 403, 409, 413, 422])

/** An email as this service writes it, whole: nothing is put around it. */
export interface Email {
  /** Who is writing, and what about in a word, which is in the address where the organization has one for each thing. */
  from?: { name?: string; mailbox?: string }
  subject: string
  html: string
  text: string
  /** `Required` is what every member has to have: nobody can turn it off. */
  category?: 'AtOnce' | 'Required'
  /** What a digest has of it, where one comes before `readBy`. */
  digest?: { summary: string; url: string }
  readBy?: Date
  /** After this it is of no use, and is not sent. */
  expiresAt?: Date
  /** What it is a part of, and what kind of thing it is, as whoever looks after deliveries has them together. */
  campaign?: string
  tags?: string[]
}

/** It was not taken. `isFinal` where asking again would be no use, and `isGone` where that service says that it has no such thing. */
export class NotTaken extends Error {
  readonly isFinal: boolean
  readonly isGone: boolean
  constructor(message: string, { isFinal = false, isGone = false, cause }: { isFinal?: boolean; isGone?: boolean; cause?: unknown } = {}) {
    super(message, { cause })
    this.name = 'NotTaken'
    this.isFinal = isFinal
    this.isGone = isGone
  }
}

/** Signs for a site, with the key this service signs in to the id service with. */
const signerOf = async (site: Site) => {
  const jwk = await signingKey(site.tenant)
  const key = await importJWK(jwk, jwk.alg)
  return (claims: Record<string, unknown>, typ: string, audience: string, goodFor: string) =>
    new SignJWT(claims).setProtectedHeader({ alg: jwk.alg, kid: jwk.kid, typ }).setIssuer(site.url).setAudience(audience).setJti(randomUUID()).setIssuedAt().setExpirationTime(goodFor).sign(key)
}

/** That this service writes to somebody: for as long as one may be good, as a letter can come back and go another way. */
const recipientOf = async (site: Site, sign: Awaited<ReturnType<typeof signerOf>>, account: string) => ({ account, proof: await sign({ sub: account }, WRITER_TYPE, site.issuer, `${SIGNED_LASTS_DAYS}d`) })

/** Ask that service something: with a `body`, to take it; without, what became of what is at that path, or to take that back. What it answers. */
const ask = async (sign: Awaited<ReturnType<typeof signerOf>>, url: string, path: string, body?: string, method: 'GET' | 'POST' | 'DELETE' = body === undefined ? 'GET' : 'POST'): Promise<Response> => {
  const token = await sign({ digest: createHash('sha256').update(body ?? (method === 'GET' ? path : `${method} ${path}`)).digest('base64url') }, REQUEST_TYPE, url, '60s')
  let response: Response
  try {
    response = await fetch(`${url}/api/v1alpha1/${path}`, {
      method,
      headers: { accept: 'application/json', authorization: `Bearer ${token}`, ...(body === undefined ? {} : { 'content-type': 'application/json' }) },
      body,
      signal: AbortSignal.timeout(PATIENCE_MS),
      redirect: 'error',
    })
  } catch (error) {
    throw new NotTaken('The service that delivers email could not be reached', { cause: error })
  }
  // Nothing of what it said, as it may quote what it was sent: but whether it was that service at all that has no such thing, and not whatever is in front of it.
  if (!response.ok) {
    const isGone = response.status === 404 && ((await response.json().catch(() => undefined)) as { reason?: unknown } | undefined)?.reason === 'NotFound'
    throw new NotTaken(`The service that delivers email answered ${response.status}`, { isFinal: NEVER.has(response.status), isGone })
  }
  return response
}

const asSent = (kind: string, { readBy, expiresAt, ...email }: Email, whom: Record<string, unknown>, idempotencyKey: string): string =>
  JSON.stringify({ apiVersion: VERSION, kind, spec: { ...whom, ...email, ...(readBy ? { readBy: readBy.toISOString() } : {}), ...(expiresAt ? { expiresAt: expiresAt.toISOString() } : {}), idempotencyKey } })

/** An email for one person. Once that service has it, what becomes of it is for whoever looks after deliveries to see. */
export const deliver = async (site: Site, url: string, account: string, email: Email, idempotencyKey: string): Promise<void> => {
  const sign = await signerOf(site)
  await ask(sign, url, 'deliveries', asSent('Delivery', email, { recipient: await recipientOf(site, sign, account), method: 'Email' }, idempotencyKey))
}

/** What was no answer at all, from what may not be that service. */
const unclear = (cause?: unknown) => new NotTaken('The service that delivers email answered something else', { cause })

/** What that service takes for a blank to fill in with what is somebody's own. */
const BLANK = /\{\{\s*([a-z][a-zA-Z0-9]{0,39})\s*\}\}/g

/**
 * The same email for each of many people. It is taken, and not sent yet: what
 * that service calls it is what to ask it by, how far it is. There is no blank
 * in what is written here, so where somebody wrote what looks like one, it is
 * filled in with itself.
 */
export const deliverToMany = async (site: Site, url: string, accounts: readonly string[], email: Email, idempotencyKey: string): Promise<string> => {
  const sign = await signerOf(site)
  const values = Object.fromEntries([email.subject, email.html, email.text].flatMap((words) => [...words.matchAll(BLANK)].map(([blank, name]) => [name, blank])))
  const recipients = await Promise.all(accounts.map(async (account) => ({ ...(await recipientOf(site, sign, account)), values })))
  const response = await ask(sign, url, 'mailings', asSent('Mailing', email, { recipients }, idempotencyKey))
  const name = ((await response.json().catch(() => undefined)) as { metadata?: { name?: unknown } } | undefined)?.metadata?.name
  if (typeof name !== 'string' || !/^[\w-]+$/.test(name)) throw unclear()
  return name
}

/** How far one of those is. The rest it can't be sent to. */
export interface HowFar {
  /** How many it has yet to go to, by email or as a letter. */
  waiting: number
  /** How many of those are letters that nobody has mailed. */
  letters: number
  /** How many it went to. */
  sent: number
  /** When the last email went, and the day the last letter was mailed, as far as that service says. */
  sentAt?: Date
  mailedOn?: string
}

const isDay = (value: unknown): value is string => typeof value === 'string' && /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value))

export const howFarIs = async (site: Site, url: string, name: string): Promise<HowFar> => {
  const response = await ask(await signerOf(site), url, `mailings/${name}`)
  const { waiting, sent, delivered, lastSentAt, letters } = ((await response.json().catch(() => undefined)) as { status?: Record<string, unknown> } | undefined)?.status ?? {}
  if (typeof waiting !== 'number' || typeof sent !== 'number' || typeof delivered !== 'number') throw unclear()
  const { toMail, lastMailedOn } = (letters ?? {}) as Record<string, unknown>
  const at = new Date(typeof lastSentAt === 'string' ? lastSentAt : Number.NaN)
  return {
    waiting,
    letters: typeof toMail === 'number' ? toMail : 0,
    sent: sent + delivered,
    ...(Number.isNaN(at.getTime()) ? {} : { sentAt: at }),
    ...(isDay(lastMailedOn) ? { mailedOn: lastMailedOn } : {}),
  }
}

/** What has not gone of one does not go: the emails that wait, and the letters that nobody has mailed. */
export const takeBack = async (site: Site, url: string, name: string): Promise<void> => {
  await ask(await signerOf(site), url, `mailings/${name}`, undefined, 'DELETE')
}
