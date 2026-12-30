import { cpSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { ROOT, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** The committees, as the page about them has them, and what somebody does there. */

const TENANT = 'elm.example'

/** Whose request is being answered. */
let signedIn: string | undefined
vi.mock('@fairgarden/members/lib/session', async (original) => ({ ...(await original<object>()), currentSession: async () => (signedIn ? { sub: signedIn } : undefined), saveWanted: async () => undefined }))
vi.mock('next/headers', () => ({ headers: async () => new Headers({ host: TENANT, 'x-forwarded-proto': 'https' }), cookies: async () => ({ get: () => undefined }) }))
vi.mock('next/server', () => ({ after: () => undefined }))
vi.mock('next/cache', () => ({ revalidatePath: () => undefined }))
vi.mock('next/navigation', () => ({
  redirect: (to: string) => {
    throw new Error(`to ${to}`)
  },
  notFound: () => {
    throw new Error('not found')
  },
}))

/** Whoever is on the Tool Committee lets people in, and nobody else. */
const WHO_LETS_IN = `# METADATA
# title: Who lets new members in
package handbook["maple-street-community-garden"].policies["who-lets-in"]

import rego.v1

# METADATA
# title: Who lets new members in
# entrypoint: true
# custom:
#   kind: permission
#   standard: membership.fairgarden.org/policies/confirming
decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}

reasons["on-tools"] := "Only the Tool Committee lets people in." if not "Tool Committee" in input.facts.roles
`

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_SECRET: 'a-test-secret', FG_POLICY_BUNDLE: 'none', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '', ...env })) vi.stubEnv(name, value)
  const [listed, committees, members, membership, actions, site] = await Promise.all([
    import('@fairgarden/members/lib/committee-list'),
    import('@fairgarden/members/lib/committees'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/committees/actions'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...listed, ...committees, ...members, ...membership, act: actions.committee, here: site.resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}
type App = Awaited<ReturnType<typeof load>>

const NAMES = { maya: 'Maya Ortiz', ben: 'Ben Ito', cam: 'Cam Reyes', dee: 'Dee Okafor', eli: 'Eli Sommer', fay: 'Fay Lindqvist', hal: 'Hal Weiss' }

describe('the committees', () => {
  const database = useDatabase()
  let app: App

  const join = (sub: keyof typeof NAMES, roles: string[], status = 'active') => database.pool.query('insert into members_members (tenant, sub, name, status, roles) values ($1, $2, $3, $4, $5)', [TENANT, sub, NAMES[sub], status, JSON.stringify(roles)])
  const idOf = async (sub: string): Promise<string> => (await database.pool.query('select id from members_members where tenant = $1 and sub = $2', [TENANT, sub])).rows[0].id
  const rolesOf = async (sub: string): Promise<string[]> => (await database.pool.query('select roles from members_members where tenant = $1 and sub = $2', [TENANT, sub])).rows[0].roles
  /** The page as somebody sees it, each committee by its id. */
  const seenBy = async (sub: string, { confirms = false, seesList = true } = {}) => Object.fromEntries((await app.committeesFor(app.here, { sub, confirms, seesList }, 'en')).map((one) => [one.id, one]))
  /** What somebody presses on it, and where that leads. */
  const press = async (sub: string | undefined, is: Parameters<App['act']>[1]['is'], committee: string, other?: string, whose = sub) => {
    signedIn = sub
    return app.act({ tenant: `host~${TENANT}`, locale: 'en' }, { is, whose: whose ? await idOf(whose) : '', committee, other: other && (await idOf(other)) }).catch((error: Error) => error.message)
  }
  /** Who is to be sent an email, and about what. */
  const emailed = async () => (await database.pool.query('select sub, about from members_emails order by sub')).rows.map(({ sub, about }) => [sub, about.what])
  const names = (people: readonly { name: string | null }[] | null) => people?.map(({ name }) => name)

  beforeEach(async () => {
    for (const table of ['members_emails', 'members_committee_results', 'members_committees', 'members_changes', 'members_signals', 'members_members']) await database.pool.query(`delete from ${table}`)
    await join('maya', ['President'])
    await join('ben', ['Compost Committee Head'])
    await join('cam', ['Compost Committee', 'Tool Committee'])
    await join('dee', [])
    await join('eli', ['Tool Committee'], 'suspended')
    await join('fay', ['Pickling Committee'])
  })
  afterEach(() => vi.unstubAllEnvs())

  describe.skipIf(!hasOpa)('of an organization whose documents have them', () => {
    let env: Record<string, string>
    beforeAll(() => {
      env = organization((documents) => cpSync(path.join(ROOT, 'e2e/documents/committees'), path.join(documents, 'committees'), { recursive: true }))
    })
    beforeEach(async () => {
      app = await load(env)
    })

    it('are those in them, and any that somebody is on besides, with whoever heads each and is on it', async () => {
      const all = await app.committeesFor(app.here, { sub: 'cam', confirms: false, seesList: true }, 'en')
      expect(all.map(({ id, joining, does, heads, others }) => [id, joining, does, names(heads), names(others)])).toEqual([
        ['compost', 'head', 'Turns the heaps, and gives out what comes of them each spring.', ['Ben Ito'], ['Cam Reyes']],
        // Whoever is on hold is on nothing.
        ['tools', 'open', 'Looks after the tool shed: what is in it, what is lent, and what needs mending.', [], ['Cam Reyes']],
        ['pickling', null, null, [], ['Fay Lindqvist']],
        ['seed-swap', 'vote', 'Plans the seed swap in March, and keeps what seeds are left over.', [], []],
      ])
      // Nobody is there by their account.
      expect(JSON.stringify(all)).not.toMatch(/"sub"|"cam"/)
    })

    it('are listed with those first that somebody is on, heads, or asked to join', async () => {
      const inOrder = async (sub: string) => Object.keys(await seenBy(sub))
      expect(await inOrder('fay')).toEqual(['pickling', 'compost', 'seed-swap', 'tools'])
      expect(await inOrder('ben')).toEqual(['compost', 'pickling', 'seed-swap', 'tools'])
      await press('dee', 'join', 'tools')
      expect(await inOrder('dee')).toEqual(['tools', 'compost', 'pickling', 'seed-swap'])
      await press('dee', 'ask', 'compost')
      expect(await inOrder('dee')).toEqual(['compost', 'tools', 'pickling', 'seed-swap'])
      // Also after a no, which is said there.
      await press('ben', 'not-now', 'compost', 'dee')
      expect(await inOrder('dee')).toEqual(['compost', 'tools', 'pickling', 'seed-swap'])
    })

    it('name nobody to whoever may not see the list of members', async () => {
      const { tools, compost } = await seenBy('cam', { seesList: false })
      expect([tools.heads, tools.others, compost.heads, compost.others]).toEqual([null, null, null, null])
      expect([tools.yours?.heads, compost.isHeaded]).toEqual([false, true])
    })

    it('are joined by anybody where they are open, and left again', async () => {
      expect(await press('dee', 'join', 'tools')).toBe('to /committees#committee-tools')
      expect(await rolesOf('dee')).toEqual(['Tool Committee'])
      expect((await seenBy('dee')).tools.yours).toEqual({ heads: false, isByPosition: false, since: { day: new Date().toISOString().slice(0, 10), how: 'self', meeting: null } })
      expect(await app.changesOf(TENANT, 'dee')).toMatchObject([{ added: ['Tool Committee'], taken: [], through: 'self' }])
      // Pressed twice, it was so already.
      await press('dee', 'join', 'tools')
      expect(await app.changesOf(TENANT, 'dee')).toHaveLength(1)
      await press('dee', 'leave', 'tools')
      expect(await rolesOf('dee')).toEqual([])
      expect((await seenBy('dee')).tools.yours).toBeNull()
      // They know.
      expect(await emailed()).toEqual([])
    })

    it('are left by whoever was on one before any of it was kept', async () => {
      expect((await seenBy('cam')).tools.yours).toEqual({ heads: false, isByPosition: false, since: undefined })
      await press('cam', 'leave', 'tools')
      expect(await rolesOf('cam')).toEqual(['Compost Committee'])
      expect((await database.pool.query("select is_on, how, day is null as unknown from members_committee_steps where sub = 'cam' order by at, is_on desc")).rows).toEqual([
        { is_on: true, how: 'before', unknown: true },
        { is_on: false, how: 'self', unknown: false },
      ])
    })

    it('are asked for where their head says yes, and only the head answers', async () => {
      // Joined by nobody on their own.
      await press('dee', 'join', 'compost')
      expect(await rolesOf('dee')).toEqual([])
      await press('dee', 'ask', 'compost')
      expect((await seenBy('dee')).compost.ask).toBe('waiting')
      expect((await seenBy('dee')).compost.asks).toEqual([])
      expect(await app.committeeAsksFor(app.here, 'ben', false)).toEqual({ waiting: 1, first: 'compost', only: { name: 'Dee Okafor', committee: 'Compost Committee' } })
      // Nor is it for anybody else to answer: neither whoever is on it, nor whoever asks, nor whoever lets people in.
      for (const other of ['cam', 'dee', 'maya'] as const) {
        expect((await app.committeeAsksFor(app.here, other, other === 'maya')).waiting, other).toBe(0)
        await press(other, 'let-in', 'compost', 'dee')
        await press(other, 'not-now', 'compost', 'dee')
      }
      expect(await rolesOf('dee')).toEqual([])
      const { asks } = (await seenBy('ben')).compost
      expect(asks).toMatchObject([{ name: 'Dee Okafor', isAllowed: true, reasons: [], first: ['They come to one of its meetings first.'] }])

      await press('ben', 'not-now', 'compost', 'dee')
      expect((await seenBy('dee')).compost.ask).toBe('declined')
      expect((await seenBy('ben')).compost.asks).toEqual([])
      await press('dee', 'ask', 'compost')
      expect((await seenBy('dee')).compost.ask).toBe('waiting')
      await press('ben', 'let-in', 'compost', 'dee')
      expect(await rolesOf('dee')).toEqual(['Compost Committee'])
      expect((await seenBy('dee')).compost).toMatchObject({ ask: null, yours: { isByPosition: false, since: { how: 'asked' } } })
      expect(await app.changesOf(TENANT, 'dee')).toMatchObject([{ through: 'member', by: { name: 'Ben Ito' } }])
      expect(await emailed()).toEqual([['dee', 'membership']])
      expect(await app.asksAt(TENANT)).toEqual([])
    })

    it('say who asks for which of them where it is one person, and how many do where it is more', async () => {
      await join('hal', [])
      await database.pool.query("update members_members set name = null where sub = 'hal'")
      await press('hal', 'ask', 'compost')
      // Nobody who gave no name is named.
      expect(await app.committeeAsksFor(app.here, 'ben', false)).toEqual({ waiting: 1, first: 'compost', only: null })
      await press('dee', 'ask', 'compost')
      expect(await app.committeeAsksFor(app.here, 'ben', false)).toEqual({ waiting: 2, first: 'compost', only: null })
      await press('hal', 'take-back', 'compost')
      expect(await app.committeeAsksFor(app.here, 'ben', false)).toMatchObject({ waiting: 1, only: { name: 'Dee Okafor' } })
    })

    it('are answered for by whoever lets people in, where nobody heads one', async () => {
      await database.pool.query("update members_members set roles = '[]' where sub = 'ben'")
      await press('dee', 'ask', 'compost')
      expect(await app.committeeAsksFor(app.here, 'ben', false)).toEqual({ waiting: 0, first: null, only: null })
      expect(await app.committeeAsksFor(app.here, 'maya', true)).toMatchObject({ waiting: 1, first: 'compost' })
      await press('dee', 'take-back', 'compost')
      expect(await app.committeeAsksFor(app.here, 'maya', true)).toMatchObject({ waiting: 0, first: null })
      expect((await seenBy('dee')).compost.ask).toBeNull()
    })

    it('are not asked for by somebody whose membership came to be on hold', async () => {
      await press('dee', 'ask', 'compost')
      await database.pool.query("update members_members set status = 'lapsed' where sub = 'dee'")
      expect((await seenBy('ben')).compost.asks).toEqual([])
      expect((await app.committeeAsksFor(app.here, 'ben', false)).waiting).toBe(0)
      await press('ben', 'let-in', 'compost', 'dee')
      expect(await rolesOf('dee')).toEqual([])
    })

    it('take nobody by a button where the committee votes, or where nothing says how', async () => {
      for (const id of ['seed-swap', 'pickling']) for (const is of ['join', 'ask'] as const) expect(await press('dee', is, id)).toBe(`to /committees#committee-${id}`)
      expect(await rolesOf('dee')).toEqual([])
      expect(await app.asksAt(TENANT)).toEqual([])
      expect(await press('dee', 'join', 'knitting')).toBe('to /committees')
    })

    it('are not left by whoever heads one, who holds a position', async () => {
      expect((await seenBy('ben')).compost.yours).toMatchObject({ heads: true, isByPosition: true })
      await press('ben', 'leave', 'compost')
      expect(await rolesOf('ben')).toEqual(['Compost Committee Head'])
    })

    it('change by nobody’s press but that of whom the page was made for', async () => {
      expect(await press(undefined, 'join', 'tools')).toBe('to /?error=signed_out')
      expect(await press('dee', 'join', 'tools', undefined, 'maya')).toBe('to /')
      expect(await press('eli', 'leave', 'tools')).toBe('to /')
      expect([await rolesOf('dee'), await rolesOf('maya'), await rolesOf('eli')]).toEqual([[], ['President'], ['Tool Committee']])
    })

    it('say what the documents want first, and why somebody can’t join yet', async () => {
      const [dee] = (await database.pool.query("select sub, status, joined_at from members_members where sub = 'dee'")).rows
      expect(await app.mayJoin(app.here, { sub: dee.sub, status: dee.status, joinedAt: dee.joined_at }, 'Preview')).toEqual({ isAllowed: true, reasons: [], first: ['They come to one of its meetings first.'] })
    })
  })

  describe.skipIf(!hasOpa)('of an organization where being on one lets somebody let people in', () => {
    beforeEach(async () => {
      app = await load(
        organization((documents) => {
          cpSync(path.join(ROOT, 'e2e/documents/committees'), path.join(documents, 'committees'), { recursive: true })
          writeFileSync(path.join(documents, 'who-lets-in.rego'), WHO_LETS_IN)
        })
      )
      await database.pool.query("update members_members set roles = '[]' where sub in ('maya', 'cam')")
      await press('dee', 'join', 'tools')
    })

    it('are not left by the last who can, until somebody else can', async () => {
      expect(await press('dee', 'leave', 'tools')).toBe('to /committees/tools/leave')
      expect(await rolesOf('dee')).toEqual(['Tool Committee'])
      await press('cam', 'join', 'tools')
      expect(await press('dee', 'leave', 'tools')).toBe('to /committees#committee-tools')
      expect([await rolesOf('dee'), await rolesOf('cam')]).toEqual([[], ['Tool Committee']])
    })

    it('are given knowing what they bring, as the form said it', async () => {
      const { change } = await import('@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/status/actions')
      signedIn = 'dee'
      const [dee, ben] = [await idOf('dee'), await idOf('ben')]
      const [offered, drawn] = [await app.committeesOffered(app.here, undefined, 'en'), app.standingKey({ status: 'active', roles: await rolesOf('ben') })]
      expect(offered.map(({ id, rights }) => [id, rights])).toEqual([['compost', []], ['pickling', []], ['seed-swap', []], ['tools', ['confirms']]])
      const save = (noted: string, committees = ['compost', 'tools']) => {
        const form = new FormData()
        for (const [name, value] of Object.entries({ whose: dee, drawn, noted, status: 'active', because: 'As voted' })) form.set(name, value)
        for (const committee of committees) form.append('committees', committee)
        return change({ tenant: `host~${TENANT}`, locale: 'en' }, ben, {}, form).catch((error: Error) => error.message)
      }
      expect([await save('[]'), await save('[["tools","keeps-dues"]]'), await save(app.saidOf(offered), ['no-such'])]).toMatchObject([{ error: 'outdated' }, { error: 'outdated' }, { error: 'outdated' }])
      expect(await rolesOf('ben')).toEqual(['Compost Committee Head'])
      expect(await save(app.saidOf(offered))).toBe(`to /list/${ben}`)
      expect(await rolesOf('ben')).toEqual(['Compost Committee Head', 'Compost Committee', 'Tool Committee'])
    })

    it('are not left by both of the last two at once', async () => {
      await press('cam', 'join', 'tools')
      const [cam, dee] = await Promise.all(['cam', 'dee'].map((sub) => app.leave(app.here, { sub, roles: ['Tool Committee'], positions: [] }, { id: 'tools', name: 'Tool Committee' })))
      expect([cam, dee]).toContain('last')
      expect([...(await rolesOf('cam')), ...(await rolesOf('dee'))]).toContain('Tool Committee')
    })
  })

  describe('of an organization without documents', () => {
    beforeEach(async () => {
      app = await load()
    })

    it('are those that somebody is on by name, which no button joins', async () => {
      const all = await seenBy('dee')
      expect(Object.values(all).map(({ id, name, joining }) => [id, name, joining])).toEqual([
        ['compost', 'Compost Committee', null],
        ['pickling', 'Pickling Committee', null],
        ['tool', 'Tool Committee', null],
      ])
      await press('dee', 'join', 'tool')
      expect(await rolesOf('dee')).toEqual([])
      await press('fay', 'leave', 'pickling')
      expect(await rolesOf('fay')).toEqual([])
      // Kept, so it is still there to join, though nobody is on it any more.
      expect((await seenBy('dee')).pickling).toMatchObject({ others: [], isHeaded: false })
    })
  })
})
