import { inspect } from 'node:util'
import { createLocalJWKSet, jwtVerify, type JSONWebKeySet } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { LANGUAGE_TAGS } from '@fairgarden/members/lib/languages'
import type { About } from '@fairgarden/members/lib/emails'
import { LOG_ID, yearNow } from '@fairgarden/members/lib/hours-written'
import type { Site } from '@fairgarden/members/lib/site'
import { useDatabase } from './helpers/database'
import { useDelivery } from './helpers/delivery'

/** What members are sent an email about: that it comes about with the thing itself, gets there, and says nothing that only some may know. */

const TENANT = 'elm.example'
const YEAR = yearNow()

const load = async (env: Record<string, string>) => {
  vi.resetModules()
  for (const what of ['emails', 'signals']) delete (globalThis as Record<symbol, unknown>)[Symbol.for(`@fairgarden/members/${what}`)]
  for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: '', FG_MEMBERS_SECRET: 'a-test-secret', FG_POLICY_BUNDLE: 'none', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '', FG_OPERATOR_TOKEN: '', ...env })) vi.stubEnv(name, value)
  const parts = await Promise.all([
    import('@fairgarden/members/lib/emails'),
    import('@fairgarden/members/lib/emails-written'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/lib/dues'),
    import('@fairgarden/members/lib/reminders'),
    import('@fairgarden/members/lib/client-keys'),
    import('@fairgarden/members/lib/site'),
    import('@fairgarden/members/lib/db'),
    import('@fairgarden/members/lib/afterwards'),
  ])
  return Object.assign({}, ...parts) as (typeof parts)[0] & (typeof parts)[1] & (typeof parts)[2] & (typeof parts)[3] & (typeof parts)[4] & (typeof parts)[5] & (typeof parts)[6] & (typeof parts)[7] & (typeof parts)[8] & (typeof parts)[9]
}

describe('the emails members are sent', () => {
  const database = useDatabase()
  const delivery = useDelivery()
  let app: Awaited<ReturnType<typeof load>>
  let site: Site
  /** What the site is called. */
  let called: string

  const starts = async (env: Record<string, string> = {}) => {
    app = await load({ FG_MEMBERS_DELIVERY_URL: delivery.url, ...env })
    site = app.resolveSite(`host~${TENANT}`, new Headers({ host: TENANT, 'x-forwarded-proto': 'https' }))!
  }
  beforeEach(async () => {
    called = 'Elm Street Garden'
    for (const table of ['members_emails', 'members_reminders', 'members_dues_asked', 'members_dues', 'members_changes', 'members_signals', 'members_applications', 'members_people', 'members_members', 'members_client_keys']) await database.pool.query(`delete from ${table}`)
    // The id service, which is asked what the site is called.
    const really = fetch
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      if (String(url).startsWith(delivery.url)) return really(url, init)
      if (String(url).includes('/brands/')) return Response.json({ spec: { displayName: called, logo: null } })
      throw new TypeError('fetch failed')
    })
    await starts()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const joins = async (sub: string, { locale = null as string | null, status = 'active', roles = [] as string[], name = sub as string | null } = {}) =>
    database.pool.query('insert into members_members (tenant, sub, name, status, roles, locale) values ($1, $2, $3, $4, $5, $6)', [TENANT, sub, name, status, JSON.stringify(roles), locale])
  const writes = async (sub: string, about: About) => (await app.db()).transaction((tx) => app.writeTo(tx, TENANT, [{ sub, about }]))
  const waiting = async () => (await database.pool.query('select sub, about, attempts, extract(epoch from next_at - now())::float8 as wait from members_emails order by sub')).rows as { sub: string; about: About; attempts: number; wait: number }[]
  const passes = (seconds: number) => database.pool.query("update members_emails set next_at = next_at - $1 * interval '1 second', expires_at = expires_at - $1 * interval '1 second'", [seconds])
  const idOf = async (sub: string) => (await app.findMember(TENANT, sub))!.id
  const words = ({ html, text, subject, digest }: Record<string, unknown>) => JSON.stringify([html, text, subject, digest])

  describe('come about', () => {
    it('as somebody else lets an applicant in, and not as somebody joins by themselves', async () => {
      await database.pool.query(`insert into members_applications (tenant, sub, email, name) values ($1, 'ana', 'ana@example.com', 'Ana')`, [TENANT])
      await database.pool.query(`insert into members_people (tenant, sub, told) values ($1, 'ana', $2)`, [TENANT, JSON.stringify({ email: { at: 1, is: 'ana@example.com' }, locale: { at: 1, is: 'es' } })])
      await app.admitMember(TENANT, { sub: 'ana', email: 'ana@example.com', name: 'Ana', status: 'active' }, { asked: true })
      await app.admitMember(TENANT, { sub: 'ben', email: 'ben@example.com', name: 'Ben', status: 'active' })
      expect((await waiting()).map(({ sub, about }) => [sub, about])).toEqual([['ana', { what: 'welcome' }]])
      await app.sendEmails(site)
      // In the language they told the id service, which is theirs from when they asked.
      expect(delivery.asked[0].spec.subject).toBe('Le damos la bienvenida a Elm Street Garden')
      expect(delivery.asked[0].spec.html).toContain('lang="es"')
    })

    it('as an applicant is turned down, which it does not say', async () => {
      await database.pool.query(`insert into members_applications (tenant, sub, email, name) values ($1, 'ana', 'ana@example.com', 'Ana')`, [TENANT])
      expect(await app.declineApplication(TENANT, 'ana')).toBe(true)
      expect(await app.declineApplication(TENANT, 'ana')).toBe(false)
      expect(await waiting()).toHaveLength(1)
      await app.sendEmails(site)
      const [{ spec }] = delivery.asked
      expect(spec).toMatchObject({ recipient: { account: 'ana' }, subject: 'Your request to join Elm Street Garden', from: { mailbox: 'membership' } })
      // At once, which is what it is where nothing else is said.
      expect(spec).not.toHaveProperty('category')
      expect(words(spec)).not.toMatch(/turned down|not accepted|ana@example/i)
      expect(spec.html).toContain(`href="https://${TENANT}/"`)
    })

    // That it does: see `dues.test.ts`, where the documents say who may change them.
    it('as somebody’s status or roles change, which it says, and not to what', async () => {
      await joins('ana', { status: 'suspended', roles: ['Treasurer'] })
      await writes('ana', { what: 'membership' })
      await app.sendEmails(site)
      const [{ spec }] = delivery.asked
      expect(spec.subject).toBe('Your membership in Elm Street Garden')
      expect(words(spec)).not.toMatch(/suspended|on hold|Treasurer/)
      expect(spec.html).toContain(`href="https://${TENANT}/status"`)
    })

    it('as what somebody asked about their dues is settled, once, and not by a part', async () => {
      await joins('ana')
      await joins('tess')
      const nothing = { months: null, state: 'none', amount: null, thousandths: null, currency: null, day: null, how: null } as const
      await app.askForArrangement(TENANT, 'ana', YEAR, 'I lost my job')
      await app.recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, state: 'part', day: `${YEAR}-01-02` } as never, 0)
      expect(await waiting()).toEqual([])
      await app.recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, state: 'waived', how: 'Agreed' } as never, 1)
      expect((await waiting()).map(({ about }) => about)).toEqual([{ what: 'dues', year: YEAR }])
      // Nobody asked: nothing is answered.
      await app.recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, state: 'arranged', how: 'Later' } as never, 2)
      expect(await waiting()).toHaveLength(1)
      await app.sendEmails(site)
      const [{ spec }] = delivery.asked
      expect(spec).toMatchObject({ subject: `An answer about your dues for ${YEAR}`, from: { mailbox: 'dues' }, tags: ['Dues'] })
      expect(words(spec)).not.toMatch(/job|waived|not asked|arranged|Agreed/i)
      // The last of the parts settles it as well; whoever keeps the record knows what they recorded of their own.
      for (const [by, sub] of [['tess', 'ana'], ['tess', 'tess']]) {
        await app.askForArrangement(TENANT, sub, YEAR, 'And now?')
        await app.answerAsk(TENANT, by, sub, YEAR)
        expect(await app.askOf(TENANT, sub, YEAR)).toBeUndefined()
      }
      expect((await waiting()).map(({ sub }) => sub)).toEqual(['ana'])
    })

    it('as somebody is reminded: every member has it, in a digest where that comes within two weeks', async () => {
      await joins('ana')
      await joins('tess', { name: 'Tess' })
      expect(await app.sendReminders(TENANT, 'tess', { to: [await idOf('ana')], about: 'hours', words: 'talk', line: 'We are at the gate every Sunday' })).toBe(1)
      await app.sendEmails(site)
      const [{ spec }] = delivery.asked
      expect(spec).toMatchObject({ category: 'Required', from: { mailbox: 'hours' }, tags: ['Reminder', 'Hours'], subject: `Your volunteer hours for ${YEAR}`, digest: { summary: expect.stringContaining('hard to find the time'), url: `https://${TENANT}/hours#${LOG_ID}` } })
      const days = (Date.parse(spec.readBy) - Date.now()) / 86_400_000
      expect(days).toBeGreaterThan(13.9)
      expect(days).toBeLessThanOrEqual(14)
      // It is still of use once it goes by itself, or that would be never.
      expect(Date.parse(spec.expiresAt) - Date.parse(spec.readBy)).toBe(3 * 86_400_000)
      for (const says of ['We are at the gate every Sunday', 'Tess sent you this reminder.', 'You can answer this email.']) expect(spec.text).toContain(says)
    })
  })

  describe('are not sent', () => {
    it('where it is not so any more', async () => {
      await joins('ana')
      // Joined since, took it back, wrote again, did it, or left.
      await writes('ana', { what: 'turned-down' })
      await writes('nobody', { what: 'turned-down' })
      await writes('gone', { what: 'welcome' })
      await writes('gone', { what: 'membership' })
      await app.askForArrangement(TENANT, 'ana', YEAR, 'One more thing')
      await writes('ana', { what: 'dues', year: YEAR })
      await joins('tess')
      await app.sendReminders(TENANT, 'tess', { to: [await idOf('ana')], about: 'hours', words: 'gentle', line: null })
      const [{ id }] = (await database.pool.query('select id from members_reminders')).rows
      await app.putAway(TENANT, 'ana', id)
      expect(await waiting()).toHaveLength(6)
      await app.sendEmails(site)
      expect([delivery.asked, await waiting()]).toEqual([[], []])
    })

    it('where no service delivers any, and nothing piles up', async () => {
      await starts({ FG_MEMBERS_DELIVERY_URL: '' })
      await joins('ana')
      await writes('ana', { what: 'welcome' })
      await app.sendEmails(site)
      expect([delivery.asked, await waiting()]).toEqual([[], []])
    })

    it('where what brought it about came to nothing', async () => {
      await joins('ana')
      const failing = app.db().then((database) =>
        database.transaction(async (tx) => {
          await app.writeTo(tx, TENANT, [{ sub: 'ana', about: { what: 'welcome' } }])
          throw new Error('It came to nothing')
        })
      )
      await expect(failing).rejects.toThrow('It came to nothing')
      expect(await waiting()).toEqual([])
    })
  })

  describe('get there', () => {
    it('signed for that email alone, with proof that this service writes to them, and no address', async () => {
      await joins('ana')
      await writes('ana', { what: 'welcome' })
      await app.sendEmails(site)
      const [asked] = delivery.asked
      const keys = { keys: await app.publishedKeys(TENANT) } as JSONWebKeySet
      expect(asked).toMatchObject({ path: '/delivery/api/v1alpha1/deliveries', kind: 'Delivery' })
      expect(await delivery.isSigned(asked, keys, `https://${TENANT}`)).toBe(true)
      const { payload } = await jwtVerify(asked.spec.recipient.proof, createLocalJWKSet(keys), { issuer: `https://${TENANT}`, audience: `https://${TENANT}/id`, typ: 'fg-recipient+jwt', requiredClaims: ['jti', 'exp'] })
      expect(payload.sub).toBe('ana')
      expect((payload.exp! - payload.iat!) / 86_400).toBe(60)
      expect(Object.keys(asked.spec.recipient).sort()).toEqual(['account', 'proof'])
      expect(asked.spec.idempotencyKey).toMatch(/^welcome-[\da-f-]{36}$/)
    })

    it('once, whoever else is sending', async () => {
      for (const sub of ['ana', 'ben', 'kim']) {
        await joins(sub)
        await writes(sub, { what: 'welcome' })
      }
      await Promise.all([app.sendEmails(site), app.sendEmails(site), app.sendEmails(site)])
      expect(delivery.asked.map(({ spec }) => spec.recipient.account).sort()).toEqual(['ana', 'ben', 'kim'])
      expect(await waiting()).toEqual([])
    })

    it('later where that service is away, by the same key, and not at all after three days', async () => {
      const said = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
      delivery.answers = () => 503
      await joins('ana')
      await writes('ana', { what: 'membership' })
      await app.sendEmails(site)
      expect(delivery.asked).toHaveLength(2)
      expect(new Set(delivery.asked.map(({ spec }) => spec.idempotencyKey)).size).toBe(1)
      const [{ attempts, wait }] = await waiting()
      expect(attempts).toBe(2)
      expect(wait).toBeGreaterThan(20)
      await passes(31)
      delivery.answers = () => 201
      await app.sendEmails(site)
      expect([delivery.asked.length, await waiting()]).toEqual([3, []])

      delivery.answers = () => 503
      await writes('ana', { what: 'membership' })
      await passes(3 * 86_400 + 1)
      await app.sendEmails(site)
      expect([delivery.asked.length, await waiting()]).toEqual([3, []])
      expect(inspect(said.mock.calls)).not.toMatch(/ana/)
    })

    it('never where that service says it will not, now or later', async () => {
      const said = vi.spyOn(console, 'error').mockImplementation(() => undefined)
      delivery.answers = () => 422
      await joins('ana')
      await writes('ana', { what: 'welcome' })
      await app.sendEmails(site)
      expect([delivery.asked.length, await waiting()]).toEqual([1, []])
      expect(inspect(said.mock.calls)).toMatch(/turned away/)
      expect(inspect(said.mock.calls)).not.toMatch(/'ana'/)
    })

    it('on every site there is, each as itself, whatever address the schedule calls', async () => {
      await joins('ana')
      await writes('ana', { what: 'welcome' })
      await database.pool.query(`insert into members_members (tenant, sub, name, status) values ('oak.example', 'ben', 'Ben', 'active')`)
      await (await app.db()).transaction((tx) => app.writeTo(tx, 'oak.example', [{ sub: 'ben', about: { what: 'welcome' } }]))
      await app.doAllThatIsDue(app.resolveSite('host~anything.example', new Headers({ host: 'anything.example' })))
      const { decodeJwt } = await import('jose')
      expect(delivery.asked.map(({ spec }) => [spec.recipient.account, decodeJwt(spec.recipient.proof).iss, decodeJwt(spec.recipient.proof).aud]).sort()).toEqual([
        ['ana', 'https://elm.example', 'https://elm.example/id'],
        ['ben', 'https://oak.example', 'https://oak.example/id'],
      ])
      expect(await waiting()).toEqual([])
      // Nothing is due: nobody is asked for anything.
      await app.doAllThatIsDue(undefined)
      expect(delivery.asked).toHaveLength(2)
    })

    it('from a preview only where they came about on one', async () => {
      await joins('ana')
      await writes('ana', { what: 'welcome' })
      await starts({ VERCEL_ENV: 'preview' })
      await writes('ana', { what: 'membership' })
      await app.sendEmails(app.resolveSite(`path~${TENANT}`, new Headers({ host: 'preview.example' }))!)
      expect((await waiting()).map(({ about }) => about)).toEqual([{ what: 'welcome' }])
    })
  })

  it('are in the language of whoever reads them, with nothing left out in any', async () => {
    // Both end in a full stop, and so do some of the sentences that end with them.
    called = 'Elm Street Garden, Inc.'
    await joins('tess', { name: 'Tess Lund Jr.' })
    const subjects = new Map<string, Set<string>>()
    for (const locale of LANGUAGE_TAGS) {
      const sub = `reads-${locale}`
      await joins(sub, { locale })
      await app.sendReminders(TENANT, 'tess', { to: [await idOf(sub)], about: 'hours', words: 'thanks', line: 'Hello' })
      const [{ id }] = (await database.pool.query('select id from members_reminders where sub = $1', [sub])).rows
      await database.pool.query(`insert into members_applications (tenant, sub, email, name, declined_at) values ($1, $2, 'x@example.com', 'X', now())`, [TENANT, `asks-${locale}`])
      await database.pool.query(`insert into members_people (tenant, sub, told) values ($1, $2, $3)`, [TENANT, `asks-${locale}`, JSON.stringify({ locale: { at: 1, is: locale } })])
      const abouts: [string, About][] = [[sub, { what: 'welcome' }], [`asks-${locale}`, { what: 'turned-down' }], [sub, { what: 'membership' }], [sub, { what: 'dues', year: YEAR - 1 }], [sub, { what: 'reminder', reminder: id }]]
      for (const [whom, about] of abouts) {
        const email = (await app.emailFor(site, { sub: whom, about }))!
        expect(email.html, `${about.what} in ${locale}`).toContain(`lang="${locale}"`)
        if (locale === 'ar' || locale === 'ur') expect(email.html).toContain('dir="rtl"')
        for (const version of [email.subject, email.text]) {
          expect(version, `${about.what} in ${locale}`).not.toMatch(/undefined|\{\s*\$|\[object/)
          expect(version, `${about.what} in ${locale}`).not.toMatch(/\.\u2069?\.(?=\s|$)/m)
          // Whoever is written to is in no email: the app has no part in how they are addressed.
          expect(version).not.toContain(sub)
        }
        expect(Buffer.byteLength(email.html), `${about.what} in ${locale}`).toBeLessThan(96 * 1024)
        const said = subjects.get(about.what) ?? new Set()
        subjects.set(about.what, said.add(email.subject))
        // A page in their own language.
        expect(email.html).toContain(locale === 'en' ? `href="https://${TENANT}/` : `href="https://${TENANT}/${locale}`)
      }
    }
    for (const [what, said] of subjects) expect(said.size, what).toBe(LANGUAGE_TAGS.length)
  })
})
