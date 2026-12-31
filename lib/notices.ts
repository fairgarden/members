import { createHash } from 'node:crypto'
import { createRemoteJWKSet, jwtVerify } from 'jose'
import { and, count, eq, inArray, isNull, lt, lte, ne, sql } from 'drizzle-orm'
import { atMost, KEYS_PATH, TooLargeError } from '@fairgarden/policy/delivery'
import { isPreview } from './config.ts'
import { db } from './db.ts'
import { deliverToMany, howFarIs, NotTaken, takeBack, type HowFar } from './delivering.ts'
import { indicators } from './indicators.ts'
import { DEFAULT_LANGUAGE } from './languages.ts'
import { withoutValues } from './log.ts'
import { members, notices, roll } from './schema.ts'
import { deliveryUrl, procedureUrl, resolveSite, type Site } from './site.ts'
import { STANDING } from './standing.ts'

/**
 * `POST /api/v1alpha1/notices`: procedure having every member told of
 * something, such as a change to the bylaws that they are to vote on. Who the
 * members are is known here, so this service says so to the one that delivers
 * email, and procedure is told only how many there are, when it was sent, and
 * how many of them it could not be sent to.
 *
 * What it says is procedure's own, in each language it has it in. Everybody
 * who is a member and not on hold gets it, and nobody can turn it off. But for
 * whoever is on the list of members that the organization had before this, and
 * has made no account yet: nobody here has anywhere to send them anything.
 *
 * It was sent once that service has sent it to everybody it can, and not as it
 * takes it: the days before a vote are counted from then, which is when the
 * last email went, or the day the last letter was mailed, whenever anybody
 * asks. Procedure asks again with the same key until that is so, and only once
 * does anybody get it. The first that comes with a key is the one that counts,
 * unless it got to nobody.
 *
 * Whoever has theirs on paper has a letter, and so has whoever an email doesn't
 * reach. That waits for somebody to mail it, and so does everybody's notice, as
 * they are to be told as well. An email that was tried and not taken is tried
 * again, for a day where it is only their address, and waited for: it can be
 * that nothing gets through to anybody, and that is not to be taken for having
 * gone. After two weeks it goes to nobody else.
 *
 * Where none of it could be handed on for a good while, it is begun again as it
 * is next asked for, and has the whole of that: however long the service that
 * delivers email was away. And one that is of the same thing as one before it
 * is in its place: what has not gone of that does not.
 */

const VERSION = 'members.fairgarden.org/v1alpha1'
const TOKEN_TYPE = 'fg-notice+jwt'
/** One email in every language there is, twice over. */
const MOST_BYTES = 4 * 1024 * 1024
/** As many as go in one mailing. */
const MOST_AT_ONCE = 5_000
/** Whoever it has not gone to in all this time it does not: the others' notice waits for them. */
const TRIED_FOR_MS = 14 * 24 * 60 * 60_000
/**
 * Where that service has taken none of it for this long, all of that begins again.
 * Procedure asks four times a day at the least, by its schedule. So where the
 * service had taken it and the answer was lost, it has asked again long before,
 * and nobody gets it twice.
 */
const NOT_BEGUN_FOR_MS = 24 * 60 * 60_000
/** Two services' clocks are no further apart than this. */
const CLOCKS_APART_MS = 5 * 60_000
/** Long after anybody would ask again. */
const KEPT_DAYS = 90

interface Version {
  subject: string
  html: string
  text: string
}

/** What every member is told: the words by their language, which are always there in English. */
export interface ToEverybody {
  mailbox?: string
  campaign?: string
  tags: string[]
  versions: Record<string, Version>
}

/** A part of it that the service that delivers email has, by the name it has it by, or none where it turned that away; and how many it is for. */
export interface Handed {
  name: string | null
  count: number
}

const answer = (status: number, body: unknown) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

const failure = (code: number, reason: string, message: string) => answer(code, { apiVersion: 'v1', kind: 'Status', metadata: {}, status: 'Failure', code, reason, message })

const keys = new Map<string, ReturnType<typeof createRemoteJWKSet>>()
const keysOf = (procedure: string) => {
  const known = keys.get(procedure)
  if (known) return known
  if (keys.size > 200) keys.clear()
  const found = createRemoteJWKSet(new URL(`${procedure}${KEYS_PATH}`), { cacheMaxAge: 60_000 })
  keys.set(procedure, found)
  return found
}

/** What came, where procedure signed it for this site a moment ago. Undefined for anybody else. */
const readSigned = async (site: Site, procedure: string, request: Request): Promise<string | undefined> => {
  const token = /^Bearer (\S+)$/i.exec(request.headers.get('authorization') ?? '')?.[1]
  if (!token) return undefined
  const body = await atMost(request, MOST_BYTES).text()
  try {
    const { payload } = await jwtVerify(token, keysOf(procedure), { issuer: procedure, audience: site.url, typ: TOKEN_TYPE, maxTokenAge: '2m', clockTolerance: 5, requiredClaims: ['exp', 'digest'] })
    return payload.digest === createHash('sha256').update(body).digest('base64url') ? body : undefined
  } catch {
    return undefined
  }
}

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value)
const isText = (value: unknown, most: number): value is string => typeof value === 'string' && value.trim() !== '' && value.length <= most
const isLine = (value: unknown, most: number): value is string => isText(value, most) && !/[\r\n]/.test(value)
/** As the service that delivers email takes one: what it would refuse is refused here, before it is kept to be tried again. */
const isName = (value: unknown, most: number): value is string => isLine(value, most) && /^[^/\\?#%]*[\p{L}\p{N}][^/\\?#%]*$/u.test(value)

/** What is asked for, or what is wrong with it. */
const read = (text: string): { key: string; about?: string; notice: ToEverybody } | string => {
  let body: unknown
  try {
    body = JSON.parse(text)
  } catch {
    return 'Send a Notice as JSON.'
  }
  if (!isObject(body) || body.apiVersion !== VERSION || body.kind !== 'Notice' || !isObject(body.spec)) return `Send a ${VERSION} Notice with a spec.`
  const { idempotencyKey, about, mailbox, campaign, tags = [], versions, ...others } = body.spec
  const [unknown] = Object.keys(others)
  if (unknown !== undefined) return `spec.${unknown} means nothing here.`
  if (!isText(idempotencyKey, 150)) return 'spec.idempotencyKey is what you know it by.'
  if (about !== undefined && !isText(about, 150)) return 'spec.about is what you know the thing by that it is of.'
  if (mailbox !== undefined && !(typeof mailbox === 'string' && mailbox.length <= 40 && /^[a-z0-9]+(?:[.-][a-z0-9]+)*$/.test(mailbox))) return 'spec.mailbox is a word for what it is about: small letters and numbers, with a - or a . between them.'
  if (campaign !== undefined && !isName(campaign, 100)) return 'spec.campaign is a name in words, with no / \\ ? # or % in it.'
  if (!Array.isArray(tags) || tags.length > 10 || new Set(tags).size < tags.length || !tags.every((tag): tag is string => isName(tag, 40))) return 'spec.tags is a list of up to ten words, each there once, with no / \\ ? # or % in them.'
  if (!isObject(versions) || !(DEFAULT_LANGUAGE in versions)) return `spec.versions has what it says by language, and at least in ${DEFAULT_LANGUAGE}.`
  const says: Record<string, Version> = {}
  for (const [locale, version] of Object.entries(versions)) {
    if (!indicators.isLocale(locale)) return `spec.versions.${locale} is no language of this service’s.`
    if (!isObject(version) || !isLine(version.subject, 500) || !isText(version.html, MOST_BYTES) || !isText(version.text, MOST_BYTES)) return `spec.versions.${locale} has a subject, html and text.`
    says[locale] = { subject: version.subject, html: version.html, text: version.text }
  }
  return { key: idempotencyKey, ...(about ? { about } : {}), notice: { ...(mailbox ? { mailbox } : {}), ...(campaign ? { campaign } : {}), tags, versions: says } }
}

type Row = typeof notices.$inferSelect

const ofRow = ({ tenant, key, preview }: Pick<Row, 'tenant' | 'key' | 'preview'>) => and(eq(notices.tenant, tenant), eq(notices.key, key), eq(notices.preview, preview))

/** That one, and none that was taken by the same key since. */
const ofTry = ({ tenant, id }: Pick<Row, 'tenant' | 'id'>) => and(eq(notices.tenant, tenant), eq(notices.id, id))

/** Nobody has it: it went as far as it can, or for a good while there was no handing on any of it. */
const cameToNothing = ({ doneAt, reached, handed, takenAt }: Row): boolean => (doneAt !== null ? reached === 0 : handed === null && Date.now() - takenAt.getTime() > NOT_BEGUN_FOR_MS)

/**
 * One that got to nobody is looked at once more before it is another try. The
 * service that delivers it may have had it go after all since, as somebody
 * there saw to what was wrong: it is on its way then, or was sent, and it goes
 * on from there. Otherwise nothing of it can go any more, by whoever: nobody
 * is to have it twice.
 */
const lookedAtAgain = async (site: Site, url: string, key: string): Promise<void> => {
  const database = await db()
  const [row] = await database.select().from(notices).where(ofRow({ tenant: site.tenant, key, preview: isPreview() }))
  if (!row?.handed || row.doneAt === null || row.reached !== 0) return
  // What that service no longer has goes nowhere either.
  const far = async (name: string) =>
    howFarIs(site, url, name).catch((error: unknown) => {
      if (error instanceof NotTaken && error.isGone) return undefined
      throw error
    })
  const parts = await Promise.all(row.handed.flatMap(({ name }) => name ?? []).map(async (name) => ({ name, now: await far(name) })))
  if (parts.some(({ now }) => now && (now.waiting > 0 || now.sent > 0))) await database.update(notices).set({ doneAt: null, reached: null, mailedOn: null }).where(ofTry(row))
  else for (const { name, now } of parts) if (now) await takeBack(site, url, name)
}

/** Take it, with whom it goes to; or what was taken before by the same key. */
const take = async (tenant: string, { key, about, notice: says }: Exclude<ReturnType<typeof read>, string>): Promise<Row> =>
  (await db()).transaction(async (tx) => {
    const itself = { tenant, key, preview: isPreview() }
    const [before] = await tx.select().from(notices).where(ofRow(itself))
    if (before && !cameToNothing(before)) return before
    // Nobody has it, so asked for once more it is another try, with whoever is a member by now.
    if (before) await tx.delete(notices).where(ofTry(before))
    await tx.delete(notices).where(and(eq(notices.tenant, tenant), lt(notices.takenAt, sql`now() - ${KEPT_DAYS} * interval '1 day'`)))
    const people = await tx.select({ sub: members.sub, locale: members.locale }).from(members).where(and(eq(members.tenant, tenant), inArray(members.status, [...STANDING]))).orderBy(members.sub)
    const [{ without }] = await tx.select({ without: count() }).from(roll).where(and(eq(roll.tenant, tenant), isNull(roll.claimedBy)))
    const accounts: Record<string, string[]> = {}
    for (const { sub, locale } of people) (accounts[locale !== null && Object.hasOwn(says.versions, locale) ? locale : DEFAULT_LANGUAGE] ??= []).push(sub)
    const [made] = await tx.insert(notices).values({ ...itself, about, says, accounts, recipients: people.length, without }).onConflictDoNothing().returning()
    // Somebody else took it just now.
    return made ?? (await tx.select().from(notices).where(ofRow(itself)))[0]
  })

/** Hand on what is left of it, one mailing for each language. One that was taken before is not sent again, and is known by the same name. */
const hand = async (site: Site, url: string, row: Row, { versions, mailbox, campaign, tags }: ToEverybody, accounts: Record<string, string[]>): Promise<Handed[]> => {
  const [database, { id, takenAt }] = [await db(), row]
  const handed = [...(row.handed ?? [])]
  let part = 0
  for (const [locale, whom] of Object.entries(accounts)) {
    for (let first = 0; first < whom.length; first += MOST_AT_ONCE) {
      if (part++ < handed.length) continue
      const some = whom.slice(first, first + MOST_AT_ONCE)
      const email = { ...versions[locale], ...(mailbox ? { from: { mailbox } } : {}), ...(campaign ? { campaign } : {}), tags, category: 'Required' as const, expiresAt: new Date(takenAt.getTime() + TRIED_FOR_MS) }
      const name = await deliverToMany(site, url, some, email, `notice-${id}-${locale}-${first / MOST_AT_ONCE}`).catch((error: unknown) => {
        if (!(error instanceof NotTaken && error.isFinal)) throw error
        console.error('[members] a notice was turned away, and is not sent to those members', withoutValues(error))
        return null
      })
      handed.push({ name, count: some.length })
      // Written down as it goes: from here on some of them may have it, and it is not begun again.
      await database.update(notices).set({ handed }).where(ofTry(row))
    }
  }
  return handed
}

/**
 * Whatever has not gone of those that this one is in place of does not go:
 * whoever mails a letter would have two for the same person, and one of them
 * old. Nor is any of them known by its key from then on. Asked for once more,
 * as where a draft is as it was, it is another, since what they were told last
 * is something else. Where that can't be had now, it is no more than that.
 */
const instead = async (site: Site, url: string, { tenant, key, preview, about, takenAt }: Row): Promise<void> => {
  if (about === null) return
  const database = await db()
  const before = await database.select({ id: notices.id, handed: notices.handed }).from(notices).where(and(eq(notices.tenant, tenant), eq(notices.preview, preview), eq(notices.about, about), ne(notices.key, key), lte(notices.takenAt, takenAt)))
  for (const { id, handed } of before) {
    try {
      for (const { name } of handed ?? []) if (name !== null) await takeBack(site, url, name)
      await database.delete(notices).where(ofTry({ tenant, id }))
    } catch (error) {
      console.warn('[members] what has not gone of a notice before this one could not be taken back', withoutValues(error))
    }
  }
}

/** With how many it has yet to go to, and how many of those by a letter that nobody has mailed. */
type OnItsWay = Row & { waiting?: number; letters?: number }

/** See how far it is, and take it further. Throws `NotTaken` where that can't be done now. */
const goOn = async (site: Site, url: string, row: Row): Promise<OnItsWay> => {
  if (row.doneAt) return row
  const database = await db()
  let handed = row.handed ?? []
  // Where somebody else is handing it on as well, what they hand on is the same, and has the same names.
  if (row.says && row.accounts) {
    handed = await hand(site, url, row, row.says, row.accounts)
    await instead(site, url, row)
    await database.update(notices).set({ handed, says: null, accounts: null }).where(ofTry(row))
  }
  let parts: HowFar[]
  try {
    parts = await Promise.all(handed.flatMap(({ name }) => (name === null ? [] : [howFarIs(site, url, name)])))
  } catch (error) {
    if (!(error instanceof NotTaken)) throw error
    // It has all of it, so it is on its way, and only how far is not to be had now.
    console.warn('[members] how far a notice to every member is could not be asked', withoutValues(error))
    return row
  }
  const sum = (of: (part: HowFar) => number) => parts.reduce((many, part) => many + of(part), 0)
  const [waiting, letters, reached] = [sum((part) => part.waiting), sum((part) => part.letters), sum((part) => part.sent)]
  const [sentAt, mailedOn] = [parts.flatMap((part) => part.sentAt ?? []).toSorted((a, b) => b.getTime() - a.getTime())[0], parts.flatMap((part) => part.mailedOn ?? []).toSorted().at(-1)]
  // After all that time they are not sent it, though it may take that service until it would have tried again to say so.
  if (waiting > 0 && Date.now() < row.takenAt.getTime() + TRIED_FOR_MS + CLOCKS_APART_MS) return { ...row, waiting, letters }
  // From when the last of those who have it was sent it, however long anybody else was waited for.
  const doneAt = sentAt ?? (mailedOn ? row.takenAt : new Date())
  const [done] = await database.update(notices).set({ doneAt, mailedOn, reached }).where(and(ofTry(row), isNull(notices.doneAt))).returning()
  // Where somebody else saw that first, it is as they did.
  return done ?? (await database.select().from(notices).where(ofRow(row)))[0]
}

const asObject = ({ key, recipients, without, reached, doneAt, mailedOn, waiting, letters }: OnItsWay) => ({
  apiVersion: VERSION,
  kind: 'Notice',
  spec: { idempotencyKey: key },
  status: {
    recipients,
    ...(doneAt === null || reached === null ? { phase: 'Sending', ...(waiting === undefined ? {} : { waiting }), ...(letters ? { letters } : {}) } : reached === 0 ? { phase: 'Failed', unreached: recipients + without } : { phase: 'Sent', sentAt: doneAt.toISOString(), ...(mailedOn ? { mailedOn } : {}), unreached: recipients + without - reached }),
  },
})

export const takeNotice = async (request: Request, segment: unknown): Promise<Response> => {
  const site = resolveSite(segment, request.headers)
  if (!site) return failure(404, 'NotFound', 'There is no such site.')
  const [procedure, url] = [procedureUrl(site), deliveryUrl(site)]
  let body: string | undefined
  try {
    body = procedure && (await readSigned(site, procedure, request))
  } catch (error) {
    if (!(error instanceof TooLargeError)) throw error
    return failure(413, 'RequestEntityTooLarge', 'That is more than one email in every language.')
  }
  if (body === undefined) return failure(401, 'Unauthorized', 'Only procedure can have every member told, in a request it signed for this site just now.')
  if (!url) return failure(501, 'NotImplemented', 'No service delivers email here.')
  const asked = read(body)
  if (typeof asked === 'string') return failure(422, 'Invalid', asked)
  try {
    await lookedAtAgain(site, url, asked.key)
    const now = await goOn(site, url, await take(site.tenant, asked))
    return answer(now.doneAt ? 200 : 202, asObject(now))
  } catch (error) {
    console.error('[members] a notice to every member could not be handed on', withoutValues(error))
    return error instanceof NotTaken ? failure(503, 'ServiceUnavailable', 'The service that delivers email can’t be asked now. Ask again with the same idempotencyKey.') : failure(500, 'InternalError', 'Something went wrong.')
  }
}
