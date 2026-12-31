import { createHash, randomUUID } from 'node:crypto'
import { exportJWK, generateKeyPair, SignJWT, type JWK } from 'jose'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDatabase } from './helpers/database'
import { useDelivery } from './helpers/delivery'

/** Procedure having every member told of something: only procedure, everybody once, and it never learns who. */

const TENANT = 'elm.example'
const MEMBERS = `https://${TENANT}`
const PROCEDURE = `https://${TENANT}/procedure`
const DAY = 24 * 60 * 60_000
/** The same in one test, however long that takes. */
const NOW = Date.now()
const ago = (ms: number) => new Date(NOW - ms).toISOString()

const load = async (env: Record<string, string>) => {
  vi.resetModules()
  for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure', FG_MEMBERS_SECRET: 'a-test-secret', FG_POLICY_BUNDLE: 'none', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '', ...env })) vi.stubEnv(name, value)
  return import('@fairgarden/members/lib/notices')
}

describe('a notice to every member', () => {
  const database = useDatabase()
  const delivery = useDelivery()
  let app: Awaited<ReturnType<typeof load>>
  let key: { sign: CryptoKey; jwk: JWK }

  beforeAll(async () => {
    const { privateKey, publicKey } = await generateKeyPair('ES256')
    key = { sign: privateKey, jwk: { ...(await exportJWK(publicKey)), kid: 'procedure', alg: 'ES256' } }
  })
  beforeEach(async () => {
    const really = fetch
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      if (String(url) === `${PROCEDURE}/auth/jwks`) return Response.json({ keys: [key.jwk] })
      return really(url, init)
    })
    for (const table of ['members_notices', 'members_members', 'members_roll', 'members_client_keys']) await database.pool.query(`delete from ${table}`)
    app = await load({ FG_MEMBERS_DELIVERY_URL: delivery.url })
    for (const [sub, locale, status] of [
      ['ana', 'es', 'active'],
      ['ben', null, 'active'],
      ['kim', 'ko', 'probationary'],
      ['lee', 'en', 'active'],
      ['away', 'es', 'suspended'],
    ]) await database.pool.query('insert into members_members (tenant, sub, name, status, locale) values ($1, $2, $2, $3, $4)', [TENANT, sub, status, locale])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const version = (subject: string) => ({ subject, html: `<!doctype html><p>${subject}</p>`, text: subject })
  const notice = (idempotencyKey: string, more: Record<string, unknown> = {}) => ({
    apiVersion: 'members.fairgarden.org/v1alpha1',
    kind: 'Notice',
    spec: { idempotencyKey, mailbox: 'documents', campaign: 'Notices', tags: ['Notice'], versions: { en: version('A change to the bylaws'), es: version('Un cambio en los estatutos') }, ...more },
  })
  const asks = async (body: unknown, { iss = PROCEDURE, aud = MEMBERS, typ = 'fg-notice+jwt', signs = JSON.stringify(body) } = {}) => {
    const text = JSON.stringify(body)
    const token = await new SignJWT({ digest: createHash('sha256').update(signs).digest('base64url') }).setProtectedHeader({ alg: 'ES256', kid: 'procedure', typ }).setIssuer(iss).setAudience(aud).setJti(randomUUID()).setIssuedAt().setExpirationTime('60s').sign(key.sign)
    return app.takeNotice(new Request(`${MEMBERS}/api/v1alpha1/notices`, { method: 'POST', body: text, headers: { host: TENANT, 'x-forwarded-proto': 'https', authorization: `Bearer ${token}` } }), `host~${TENANT}`)
  }

  const jwks = async () => (await import('@fairgarden/members/lib/client-keys')).publishedKeys(TENANT).then((keys) => ({ keys }) as never as { keys: JWK[] })
  const status = async (response: Response) => (await response.json()).status as { phase: string; recipients: number; waiting?: number; letters?: number; unreached?: number; sentAt?: string; mailedOn?: string }

  it('goes to each who is one and not on hold, in the language they read, as what nobody can turn off', async () => {
    const response = await asks(notice('one'))
    expect(response.status).toBe(200)
    const { sentAt, ...how } = await status(response)
    expect(how).toEqual({ phase: 'Sent', recipients: 4, unreached: 0 })
    expect(Math.abs(Date.parse(sentAt!) - Date.now())).toBeLessThan(10_000)
    expect(delivery.asked.map(({ path }) => path)).toEqual(['/delivery/api/v1alpha1/mailings', '/delivery/api/v1alpha1/mailings'])
    const by = Object.fromEntries(delivery.asked.map(({ spec }) => [spec.subject, spec]))
    const whom = (subject: string) => by[subject].recipients.map(({ account }: { account: string }) => account)
    // There is none in Korean, so it is in English.
    expect([whom('A change to the bylaws'), whom('Un cambio en los estatutos')]).toEqual([['ben', 'kim', 'lee'], ['ana']])
    for (const spec of Object.values(by) as (typeof delivery.asked)[number]['spec'][]) {
      expect(spec).toMatchObject({ category: 'Required', from: { mailbox: 'documents' }, campaign: 'Notices', tags: ['Notice'] })
      // It goes by itself, and waits for no digest: the days are counted from when it was sent.
      expect(spec).not.toHaveProperty('readBy')
      // Nor does everybody’s notice wait for ever for somebody it can’t be sent to.
      expect(Date.parse(spec.expiresAt) - Date.now()).toBeGreaterThan(13.9 * DAY)
      expect(Date.parse(spec.expiresAt) - Date.now()).toBeLessThanOrEqual(14 * DAY)
    }
    // Neither what it said nor whom it went to is kept once it is handed on.
    expect((await database.pool.query('select says, accounts, recipients, reached from members_notices')).rows).toEqual([{ says: null, accounts: null, recipients: 4, reached: 4 }])
    // What it asks after is signed for that alone.
    const { keys } = await jwks()
    for (const { path, authorization } of delivery.looked) expect(await delivery.isSigned({ authorization, body: path } as never, { keys }, MEMBERS)).toBe(true)
  })

  it('was sent once nobody is waiting for it, and not as the service that delivers email takes it', async () => {
    delivery.became = (count, key) => (key.includes('-en-') ? { waiting: 2, sent: count - 2 } : { sent: count })
    const first = await asks(notice('one'))
    expect([first.status, await status(first)]).toEqual([202, { phase: 'Sending', recipients: 4, waiting: 2 }])
    const second = await asks(notice('one'))
    expect([second.status, await status(second)]).toEqual([202, { phase: 'Sending', recipients: 4, waiting: 2 }])
    // It has it already, and is only asked how far it is.
    expect([delivery.asked.length, delivery.looked.length]).toEqual([2, 4])
    // One of them has no address any more, and somebody cancelled another's.
    delivery.became = (count, key) => (key.includes('-en-') ? { delivered: 1, failed: 1, cancelled: 1 } : { sent: count })
    const last = await asks(notice('one'))
    const { sentAt, ...how } = await status(last)
    expect([last.status, how]).toEqual([200, { phase: 'Sent', recipients: 4, unreached: 2 }])
    // From then on that is when it was, whatever becomes of any of them.
    delivery.became = (count) => ({ failed: count })
    expect(await status(await asks(notice('one')))).toEqual({ ...how, sentAt })
  })

  it('was sent when the last of it went, whenever it is asked about', async () => {
    delivery.became = (count, key) => ({ sent: count, lastSentAt: key.includes('-en-') ? '2027-01-05T15:00:00.000Z' : '2027-01-05T14:00:00.000Z', letters: { toMail: 0, mailed: 0 } })
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sent', recipients: 4, unreached: 0, sentAt: '2027-01-05T15:00:00.000Z' })
  })

  it('waits for the letters of those who have theirs on paper, and says how many are still to be mailed, and the day the last was', async () => {
    const letters = (toMail: number, lastMailedOn?: string) => void (delivery.became = (count, key) => (key.includes('-en-') ? { waiting: toMail, sent: count - toMail, lastSentAt: ago(3 * DAY), letters: { toMail, mailed: 2 - toMail, ...(lastMailedOn ? { lastMailedOn } : {}) } } : { sent: count, lastSentAt: ago(4 * DAY) }))
    letters(2)
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sending', recipients: 4, waiting: 2, letters: 2 })
    await database.pool.query(`update members_notices set taken_at = now() - interval '3 days'`)
    letters(1, '2027-01-07')
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sending', recipients: 4, waiting: 1, letters: 1 })
    letters(0, '2027-01-08')
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sent', recipients: 4, unreached: 0, sentAt: ago(3 * DAY), mailedOn: '2027-01-08' })
  })

  it('waits for every email, however often it was tried: it may be that nothing gets through to anybody', async () => {
    delivery.became = (count) => ({ waiting: count, sent: 0 })
    expect((await asks(notice('one'))).status).toBe(202)
    await database.pool.query(`update members_notices set taken_at = now() - interval '3 days'`)
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sending', recipients: 4, waiting: 4 })
    // All but one of them went once it did, and it counts from then.
    delivery.became = (count, key) => (key.includes('-en-') ? { failed: 1, sent: count - 1, lastSentAt: ago(61 * 60_000) } : { sent: count, lastSentAt: ago(2 * DAY) })
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sent', recipients: 4, unreached: 1, sentAt: ago(61 * 60_000) })
  })

  it('goes to nobody else after two weeks, and counts from when the others were sent it', async () => {
    delivery.became = (count, key) => (key.includes('-en-') ? { waiting: 1, sent: count - 1, lastSentAt: ago(13 * DAY), letters: { toMail: 1, mailed: 0 } } : { sent: count })
    expect((await asks(notice('one'))).status).toBe(202)
    await database.pool.query(`update members_notices set taken_at = now() - interval '13 days 23 hours'`)
    expect((await asks(notice('one'))).status).toBe(202)
    // That service only finds that it is over as it would have tried again.
    await database.pool.query(`update members_notices set taken_at = now() - interval '14 days 1 hour'`)
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sent', recipients: 4, unreached: 1, sentAt: ago(13 * DAY) })
  })

  it('is in place of an earlier one of the same thing, and of no other', async () => {
    delivery.became = (count) => ({ waiting: 1, sent: count - 1, lastSentAt: ago(0), letters: { toMail: 1, mailed: 0 } })
    await asks(notice('draft-1', { about: 'draft' }))
    await asks(notice('other-1', { about: 'other' }))
    await asks(notice('alone'))
    const [first] = (await database.pool.query(`select id from members_notices where key = 'draft-1'`)).rows
    expect(delivery.takenBack).toEqual([])
    await asks(notice('draft-2', { about: 'draft' }))
    expect(delivery.takenBack.map(({ key }) => key).toSorted()).toEqual([`notice-${first.id}-en-0`, `notice-${first.id}-es-0`])
    const { keys } = await jwks()
    for (const { path, authorization } of delivery.takenBack) expect(await delivery.isSigned({ authorization, body: `DELETE ${path}` } as never, { keys }, MEMBERS)).toBe(true)
    // Once, however often it is asked how far it is.
    await asks(notice('draft-2', { about: 'draft' }))
    expect(delivery.takenBack).toHaveLength(2)
    // As it was before, it is another: what they were told last is something else.
    delivery.asked.length = 0
    await asks(notice('draft-1', { about: 'draft' }))
    expect(delivery.asked).toHaveLength(2)
    expect(delivery.takenBack).toHaveLength(4)
  })

  it('has all of that time once there is a service that takes it, however long there was none', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    delivery.answers = () => 401
    expect((await asks(notice('one'))).status).toBe(503)
    await database.pool.query(`update members_notices set taken_at = now() - interval '26 hours'`)
    // By then somebody has joined.
    await database.pool.query(`insert into members_members (tenant, sub, name, status) values ($1, 'new', 'New', 'active')`, [TENANT])
    delivery.answers = () => 201
    delivery.asked.length = 0
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Sent', recipients: 5, unreached: 0 })
    for (const { spec } of delivery.asked) expect(Date.parse(spec.expiresAt) - Date.now()).toBeGreaterThan(13.9 * DAY)
  })

  it('is by the name it had where the answer was lost, for as long as it takes procedure to ask again', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    delivery.answers = () => 503
    expect((await asks(notice('one'))).status).toBe(503)
    const names = new Set(delivery.asked.map(({ spec }) => spec.idempotencyKey))
    await database.pool.query(`update members_notices set taken_at = now() - interval '13 hours'`)
    delivery.answers = () => 201
    expect((await asks(notice('one'))).status).toBe(200)
    expect(delivery.asked.filter(({ spec }) => !names.has(spec.idempotencyKey)).length).toBeLessThanOrEqual(1)
    expect(delivery.asked.at(0)!.spec.idempotencyKey).toMatch(new RegExp((await database.pool.query('select id from members_notices')).rows[0].id))
  })

  it('is not begun again once some of them may have it', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    let first = ''
    delivery.answers = ({ spec }) => ((first ||= spec.idempotencyKey) === spec.idempotencyKey ? 201 : 503)
    expect((await asks(notice('one'))).status).toBe(503)
    await database.pool.query(`update members_notices set taken_at = now() - interval '30 hours'`)
    delivery.answers = () => 201
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Sent', recipients: 4 })
    const names = delivery.asked.map(({ spec }) => spec.idempotencyKey)
    // The one that it had is not handed on once more, and the other is, by the name it had.
    expect([names.length, new Set(names).size, names.filter((name) => name === first).length]).toEqual([3, 2, 1])
  })

  it('is on its way where it was taken, and how far it is can’t be asked', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    delivery.became = () => ({ waiting: 'some' as never })
    const response = await asks(notice('one'))
    expect([response.status, await status(response)]).toEqual([202, { phase: 'Sending', recipients: 4 }])
  })

  it('says how many are on the list that the organization had before, and have no account it could go to', async () => {
    for (const [name, claimedBy] of [['Ana', 'ana'], ['Old Mr. Hill', null], ['Rosa', null]]) await database.pool.query('insert into members_roll (tenant, name, claimed_by) values ($1, $2, $3)', [TENANT, name, claimedBy])
    await database.pool.query(`insert into members_roll (tenant, name) values ('oak.example', 'Somebody else')`)
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Sent', recipients: 4, unreached: 2 })
  })

  it.each([
    ['turned away', () => void (delivery.answers = () => 403)],
    ['sent to none of them', () => void (delivery.became = (count) => ({ failed: count }))],
    ['for nobody', () => database.pool.query('delete from members_members')],
  ])('has failed where it was %s, and asked for again is another try', async (_, happens) => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await database.pool.query(`insert into members_roll (tenant, name) values ($1, 'Rosa')`, [TENANT])
    await happens()
    const response = await asks(notice('one'))
    expect(response.status).toBe(200)
    const { recipients, ...how } = await status(response)
    expect(how).toEqual({ phase: 'Failed', unreached: recipients + 1 })
    const before = new Set(delivery.asked.map(({ spec }) => spec.idempotencyKey))
    delivery.answers = () => 201
    delivery.became = (count, key) => (before.has(key) ? { failed: count } : { sent: count })
    await database.pool.query(`insert into members_members (tenant, sub, name, status) values ($1, 'new', 'New', 'active')`, [TENANT])
    delivery.asked.length = 0
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Sent', recipients: recipients + 1, unreached: 1 })
    // By another name, or that service would say that it has it already.
    expect(delivery.asked.length).toBeGreaterThan(0)
    for (const { spec } of delivery.asked) expect(before).not.toContain(spec.idempotencyKey)
    // What was handed on before can't go any more, whoever presses for it there.
    expect(delivery.takenBack.every(({ key }) => before.has(key))).toBe(true)
  })

  it('goes on from there where it went after all, since somebody saw to it, and nobody gets it twice', async () => {
    delivery.became = (count) => ({ failed: count })
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Failed' })
    delivery.asked.length = 0
    delivery.became = (count) => ({ waiting: 1, sent: count - 1, lastSentAt: ago(DAY) })
    expect(await status(await asks(notice('one')))).toMatchObject({ phase: 'Sending' })
    delivery.became = (count) => ({ sent: count, lastSentAt: ago(DAY) })
    expect(await status(await asks(notice('one')))).toEqual({ phase: 'Sent', recipients: 4, unreached: 0, sentAt: ago(DAY) })
    expect([delivery.asked, delivery.takenBack]).toEqual([[], []])
    // And where that is not to be had now, it is not begun again for it.
    delivery.became = (count) => ({ failed: count })
    expect(await status(await asks(notice('two')))).toMatchObject({ phase: 'Failed' })
    delivery.asked.length = 0
    delivery.became = () => ({ waiting: 'some' as never })
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect((await asks(notice('two'))).status).toBe(503)
    expect(delivery.asked).toEqual([])
    // But where that service has none of it any more, there is nothing to wait for.
    delivery.forgets()
    delivery.became = (count) => ({ sent: count })
    expect(await status(await asks(notice('two')))).toMatchObject({ phase: 'Sent', recipients: 4 })
    expect(delivery.asked.length).toBeGreaterThan(0)
    expect(delivery.takenBack).toEqual([])
  })

  it('goes once, however often it is asked for, and to whoever was a member then', async () => {
    delivery.answers = ({ spec }) => (spec.subject.startsWith('Un') ? 503 : 201)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    expect((await asks(notice('one'))).status).toBe(503)
    // Somebody joins, and another leaves, before it could all be sent.
    await database.pool.query(`insert into members_members (tenant, sub, name, status) values ($1, 'new', 'New', 'active')`, [TENANT])
    await database.pool.query(`delete from members_members where sub = 'ben'`)
    delivery.answers = () => 200
    const both = await Promise.all([asks(notice('one')), asks(notice('one'))])
    expect(both.map((response) => response.status)).toEqual([200, 200])
    // Both say the same of when it was.
    expect(new Set(await Promise.all(both.map(async (response) => (await status(response)).sentAt))).size).toBe(1)
    const said = new Map<string, Set<string>>()
    for (const { spec } of delivery.asked) said.set(spec.idempotencyKey, (said.get(spec.idempotencyKey) ?? new Set()).add(JSON.stringify([spec.expiresAt, spec.recipients.map(({ account }: { account: string }) => account)])))
    // What that service goes by to tell that it has it already.
    expect([...said.values()].map((lists) => lists.size)).toEqual([1, 1])
    const before = delivery.asked.length
    const last = await asks(notice('one', { versions: { en: version('Something else') } }))
    expect(last.status).toBe(200)
    expect(await status(last)).toMatchObject({ phase: 'Sent', recipients: 4 })
    expect(delivery.asked).toHaveLength(before)
  })

  it('says what somebody wrote as it is, where that looks like a blank to fill in', async () => {
    const words = 'Write {{name}}, {{ firstName }} or {{Not one}}'
    await asks(notice('one', { versions: { en: version(words) } }))
    const [{ spec }] = delivery.asked
    expect([spec.subject, spec.text]).toEqual([words, words])
    for (const { values } of spec.recipients) expect(values).toEqual({ name: '{{name}}', firstName: '{{ firstName }}' })
  })

  it('is forgotten long after it was asked for, sent or not', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    delivery.answers = () => 503
    await asks(notice('one'))
    delivery.answers = () => 201
    await asks(notice('two'))
    await database.pool.query(`update members_notices set taken_at = now() - interval '91 days'`)
    await asks(notice('three'))
    expect((await database.pool.query('select key from members_notices')).rows).toEqual([{ key: 'three' }])
  })

  it('is procedure’s to send, and nobody else’s', async () => {
    const statuses = await Promise.all([
      asks(notice('one'), { iss: 'https://elsewhere.example' }),
      asks(notice('one'), { aud: 'https://oak.example' }),
      asks(notice('one'), { typ: 'fg-policy-delivery+jwt' }),
      asks(notice('one'), { signs: 'something else' }),
      app.takeNotice(new Request(`${MEMBERS}/api/v1alpha1/notices`, { method: 'POST', body: '{}', headers: { host: TENANT } }), `host~${TENANT}`),
    ])
    expect(statuses.map(({ status }) => status)).toEqual([401, 401, 401, 401, 401])
    expect(delivery.asked).toEqual([])
  })

  it('says what is wrong with one, and that nothing can send it where nothing can', async () => {
    const wrong = [{ kind: 'Notice' }, notice(''), notice('one', { versions: { es: version('Hola') } }), notice('one', { versions: { en: version('Hello'), xx: version('?') } }), notice('one', { versions: { en: { subject: 'Hello' } } }), notice('one', { mailbox: 'Not a mailbox' }), notice('one', { mailbox: 'documents-' }), notice('one', { campaign: 'Half/half' }), notice('one', { tags: ['50%'] }), notice('one', { tags: ['Notice', 'Notice'] }), notice('one', { versions: { en: { ...version('Two'), subject: 'Two\nlines' } } }), notice('one', { readBy: 'soon' })]
    for (const one of wrong) expect((await asks(one)).status, JSON.stringify(one).slice(0, 200)).toBe(422)
    app = await load({ FG_MEMBERS_DELIVERY_URL: '' })
    expect((await asks(notice('one'))).status).toBe(501)
    expect((await database.pool.query('select 1 from members_notices')).rows).toEqual([])
  })
})
