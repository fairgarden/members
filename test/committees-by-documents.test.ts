import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useServices } from './helpers/asking'
import { useDatabase } from './helpers/database'
import { hasOpa, organization, someoneElsesKey } from './helpers/organization'

/** The committees as the documents come to say something else of them: one is called something else, or is over, or was never one. */

const TENANT = 'elm.example'
const MEETINGS = `https://${TENANT}/meetings`
const GARDEN = 'handbook["maple-street-community-garden"]'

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

type Documents = (documents: string) => void

/** Committees as documents have them, each by its id, and what it is called. */
const committees =
  (all: Record<string, string>): Documents =>
  (documents) => {
    for (const [id, title] of Object.entries(all))
      writeFileSync(path.join(documents, `${id}.committee.rego`), `# METADATA\n# title: ${title}\n# custom:\n#   committee: {id: ${id}, name: ${title}, purpose: "Turns the heaps."}\npackage ${GARDEN}.committees["${id}"]\n\nimport rego.v1\n\nid := "${id}"\n`)
  }

/** What they answer of the bodies that meet, or of the positions there are. */
const says = (standard: 'bodies' | 'positions', all: readonly Record<string, unknown>[]): Documents => (documents) => {
  mkdirSync(path.join(documents, 'said'), { recursive: true })
  writeFileSync(
    path.join(documents, 'said', `${standard}.rego`),
    `package ${GARDEN}.policies.${standard}\n\nimport rego.v1\n\n# METADATA\n# title: What there is\n# entrypoint: true\n# custom:\n#   kind: statement\n#   terms:\n#     - ${standard}\n#   standard: authorities.fairgarden.org/policies/${standard}\ndecision := {"statement": "What there is.", "terms": {"${standard}": ${JSON.stringify(all)}}, "missing": []}\n`
  )
}
const all =
  (...those: Documents[]): Documents =>
  (documents) => {
    for (const one of those) one(documents)
  }

/** As a process that starts now. */
const load = async (env: Record<string, string> = {}) => {
  const began = performance.now()
  vi.spyOn(process, 'uptime').mockImplementation(() => (performance.now() - began) / 1000)
  vi.resetModules()
  vi.unstubAllEnvs()
  for (const [name, value] of Object.entries({
    FG_MEMBERS_ID_URL: 'https://{tenant}/id',
    FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure',
    FG_MEMBERS_SERVICE_MEETINGS_URL: 'https://{tenant}/meetings',
    FG_MEMBERS_SECRET: 'a-test-secret',
    FG_POLICY_BUNDLE: 'none',
    FG_TENANT: '',
    FG_MEMBERS_URL: '',
    VERCEL_ENV: '',
    ...env,
  })) vi.stubEnv(name, value)
  const [results, kept, listed, members, membership, rosters, site, pressed, form] = await Promise.all([
    import('@fairgarden/members/lib/committee-results'),
    import('@fairgarden/members/lib/committees'),
    import('@fairgarden/members/lib/committee-list'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/lib/roster-reviews'),
    import('@fairgarden/members/lib/site'),
    import('@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/committees/actions'),
    import('@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/status/actions'),
  ])
  return { ...results, ...kept, ...listed, ...members, ...membership, ...rosters, press: pressed.committee, change: form.change, here: site.resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

describe.skipIf(!hasOpa)('a committee, as the documents have it by now', () => {
  const database = useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  let services: Awaited<ReturnType<typeof useServices>>

  beforeAll(async () => {
    services = await useServices({ meetings: MEETINGS })
  })
  beforeEach(async () => {
    services.publish()
    signedIn = undefined
    for (const table of ['committee_results', 'committees', 'changes', 'signals', 'members', 'policy_revisions']) await database.pool.query(`delete from members_${table}`)
    await join('maya', ['President'])
    await join('ben', ['Tool Committee'])
    await join('cam', [])
    await join('dee', ['Tool Committee Head'])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const join = (sub: string, roles: string[]) => database.pool.query('insert into members_members (tenant, sub, name, roles) values ($1, $2, $2, $3)', [TENANT, sub, JSON.stringify(roles)])
  const rolesOf = async (): Promise<Record<string, string[]>> => Object.fromEntries((await database.pool.query('select sub, roles from members_members where tenant = $1 order by sub', [TENANT])).rows.map(({ sub, roles }) => [sub, roles]))
  const idOf = async (sub: string): Promise<string> => (await database.pool.query('select id from members_members where sub = $1', [sub])).rows[0].id
  const built = new Map<Documents, Record<string, string>>()
  const environmentOf = (documents: Documents) => {
    const found = built.get(documents) ?? organization(documents)
    built.set(documents, found)
    return found
  }
  const goBy = async (documents: Documents) => (app = await load(environmentOf(documents)))
  const here = async () => (await app.committeesHere(app.here)).map(({ id, name }) => [id, name])
  const onIt = async (committee: string) => {
    const request = await services.request('meetings', TENANT, '/api/v1alpha1/rosterreviews', 'fg-roster+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'RosterReview', spec: { body: `committee:${committee}` } })
    return ((await (await app.reviewRoster(request, `host~${TENANT}`)).json()).status.people as { account: string }[]).map(({ account }) => account)
  }
  const tell = async (spec: Record<string, unknown>) => {
    const meeting = { body: 'membership', name: 'Annual meeting', heldOn: '2027-01-12', url: `${MEETINGS}/meetings/k7m2qp` }
    const request = await services.request('meetings', TENANT, '/api/v1alpha1/committeeresults', 'fg-committee+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'CommitteeResult', spec: { uid: 'k7m2qp.1', revision: 1, meeting, ...spec } })
    const response = await app.takeCommitteeResult(request, `host~${TENANT}`, async (word) => word)
    return { code: response.status, ...((await response.json()) as { reason?: string; message?: string; status: { committee: { id: string } } }) }
  }
  const signals = async () => (await database.pool.query('select distinct sub from members_signals order by sub')).rows.map(({ sub }) => sub)
  const TOOLS = { id: 'tools', name: 'Tool Committee' }

  describe('that is over', () => {
    const BOTH = committees({ tools: 'Tool Committee', compost: 'Compost Committee' })
    const COMPOST = committees({ compost: 'Compost Committee' })
    // Adopted anew, so another version.
    const [BOTH_AGAIN, COMPOST_AGAIN] = [BOTH, COMPOST].map((one) => all(one, says('positions', [])))
    beforeEach(async () => {
      await goBy(BOTH)
      await here()
      await app.step(TENANT, TOOLS, 'cam', true, { how: 'self', by: 'cam' })
      await database.pool.query('delete from members_signals')
    })

    it('has nobody on it any more, whom the other services are told of, and the record says from when to when, and why', async () => {
      await goBy(COMPOST)
      expect(await here()).toEqual([['compost', 'Compost Committee']])
      // Whoever headed it holds a position, which is for the id service to end.
      expect(await rolesOf()).toEqual({ ben: [], cam: [], dee: ['Tool Committee Head'], maya: ['President'] })
      expect(await signals()).toEqual(['ben', 'cam'])
      expect(app.membershipClaim((await app.findMember(TENANT, 'cam'))!).roles).toEqual([])
      expect((await app.changesOf(TENANT, 'cam')).map(({ added, taken, through }) => [added, taken, through])).toEqual([[[], ['Tool Committee'], 'documents'], [['Tool Committee'], [], 'self']])
      expect((await database.pool.query('select sub, is_on, how from members_committee_steps order by sub, at')).rows).toEqual([
        { sub: 'ben', is_on: true, how: 'before' },
        { sub: 'ben', is_on: false, how: 'documents' },
        { sub: 'cam', is_on: true, how: 'self' },
        { sub: 'cam', is_on: false, how: 'documents' },
      ])
      expect((await app.committeesOffered(app.here, { sub: 'cam', roles: [], positions: [] }, 'en')).map(({ id }) => id)).toEqual(['compost'])
      expect((await onIt('tools')).filter((one) => one !== 'dee')).toEqual([])
      // Once is enough.
      await here()
      expect(await app.changesOf(TENANT, 'cam')).toHaveLength(2)
    })

    it('has nobody on it by itself where it comes back, and whoever joins it then is', async () => {
      await goBy(COMPOST)
      await here()
      await new Promise((resolve) => setTimeout(resolve, 5))
      await goBy(BOTH_AGAIN)
      expect(await here()).toEqual([['compost', 'Compost Committee'], ['tools', 'Tool Committee']])
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
      await app.step(TENANT, TOOLS, 'ben', true, { how: 'self', by: 'ben' })
      expect(await rolesOf()).toMatchObject({ ben: ['Tool Committee'], cam: [] })
      // And over again.
      await new Promise((resolve) => setTimeout(resolve, 5))
      await goBy(COMPOST_AGAIN)
      await here()
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
    })

    it('is over once more where the documents went back to an earlier version, and on again', async () => {
      const soon = () => new Promise((resolve) => setTimeout(resolve, 5))
      await goBy(COMPOST)
      await here()
      await soon()
      await goBy(BOTH)
      await here()
      await app.step(TENANT, TOOLS, 'ben', true, { how: 'self', by: 'ben' })
      await soon()
      await goBy(COMPOST)
      expect(await here()).toEqual([['compost', 'Compost Committee']])
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
    })

    it('does not come back by a process that is on its way out, and went by the documents that had it', async () => {
      const older = app
      await new Promise((resolve) => setTimeout(resolve, 5))
      const uptime = vi.mocked(process.uptime).getMockImplementation()!
      await goBy(COMPOST)
      await here()
      const [newer, newerUptime] = [app, vi.mocked(process.uptime).getMockImplementation()!]
      vi.mocked(process.uptime).mockImplementation(uptime)
      app = older
      await here()
      vi.mocked(process.uptime).mockImplementation(newerUptime)
      app = newer
      await here()
      expect((await database.pool.query("select ended_at >= said_at as is_over from members_committees where goes_by = 'tools'")).rows).toEqual([{ is_over: true }])
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
    })

    it('is not over by documents that can’t be read, or that aren’t there', async () => {
      const were = await rolesOf()
      const both = [['compost', 'Compost Committee'], ['tools', 'Tool Committee']]
      app = await load()
      expect(await here()).toEqual(both)
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      app = await load({ ...environmentOf(COMPOST), FG_POLICY_PUBLIC_KEY: someoneElsesKey() })
      expect(await here()).toEqual(both)
      // What decides is there, and what it was made of can't be read.
      const broken = organization(COMPOST)
      writeFileSync(broken.FG_POLICY_WHOLE_BUNDLE, 'no bundle')
      app = await load(broken)
      expect(await here()).toEqual(both)
      expect(await rolesOf()).toEqual(were)
    })

    it('is not over by the documents of an older deployment that runs still, or of a preview', async () => {
      const older = environmentOf(COMPOST)
      app = await load(older)
      // It ran before the committee was written down.
      await database.pool.query("update members_committees set said_at = now() + interval '1 hour'")
      expect((await here()).map(([id]) => id)).not.toContain('tools')
      expect(await rolesOf()).toMatchObject({ ben: ['Tool Committee'], cam: ['Tool Committee'] })
      // Whoever plans meetings is told no other than the pages here say.
      expect(await onIt('tools')).toEqual([])
      expect(await onIt('compost')).toEqual([])
      await database.pool.query("update members_committees set said_at = now() - interval '1 hour'")
      app = await load({ ...older, VERCEL_ENV: 'preview' })
      await here()
      expect(await rolesOf()).toMatchObject({ ben: ['Tool Committee'], cam: ['Tool Committee'] })
      app = await load(older)
      await here()
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
    })

    it('takes nobody by what a meeting decided before, and is there again where a later one creates it', async () => {
      await goBy(COMPOST)
      await here()
      const [today, later] = [new Date().toISOString().slice(0, 10), '2999-01-01']
      const meeting = (heldOn: string) => ({ body: 'membership', name: 'Annual meeting', heldOn, url: `${MEETINGS}/meetings/k7m2qp` })
      expect(await tell({ uid: 'before', committee: TOOLS, meeting: meeting('2020-01-12'), joined: ['cam', 'nora'] })).toMatchObject({ code: 200 })
      expect(await tell({ uid: 'that-day', committee: TOOLS, meeting: meeting(today), joined: ['cam'] })).toMatchObject({ code: 200 })
      expect(await rolesOf()).toMatchObject({ cam: [] })
      await app.admitMember(TENANT, { sub: 'nora', email: 'nora@example.org', name: 'Nora', status: 'active' })
      expect(await rolesOf()).toMatchObject({ nora: [] })
      expect(await tell({ uid: 'joins', committee: TOOLS, meeting: meeting(later), joined: ['cam'] })).toMatchObject({ code: 422, reason: 'CommitteeOver' })
      expect(await tell({ uid: 'again', committee: { name: 'Tool Committee' }, created: true, meeting: meeting(later), joined: ['ben'] })).toMatchObject({ code: 200 })
      expect(await rolesOf()).toMatchObject({ ben: ['Tool Committee'], cam: [] })
      expect(await here()).toEqual([['compost', 'Compost Committee'], ['tools', 'Tool Committee']])
    })

    it('has nobody who asks to be on it, either', async () => {
      await app.askToJoin(TENANT, TOOLS, 'maya')
      await goBy(COMPOST)
      await here()
      expect(await app.asksAt(TENANT)).toEqual([])
    })

    it('is told from one that nobody noticed had been in the documents', async () => {
      // Nobody ever looked at a page of it, and somebody is on it by their role alone.
      for (const table of ['committees', 'changes', 'signals']) await database.pool.query(`delete from members_${table}`)
      await goBy(BOTH)
      await here()
      await goBy(COMPOST)
      await here()
      expect(await rolesOf()).toMatchObject({ ben: [], cam: [] })
    })
  })

  describe('that is called something else', () => {
    it('keeps everybody, also those on it by role alone, and by another way to say it', async () => {
      await database.pool.query("update members_members set roles = '[\"the tool committee\"]' where sub = 'cam'")
      await join('eli', ['Member of the Tool Committee', 'Compost Committee'])
      await join('fay', ['Tools'])
      await goBy(committees({ shed: 'Tool Committee', compost: 'Compost Committee' }))
      expect(await onIt('shed')).toEqual(['ben', 'cam', 'dee', 'eli', 'fay'])
      await goBy(committees({ shed: 'Repair Committee', compost: 'Compost Committee' }))
      expect(await here()).toEqual([['compost', 'Compost Committee'], ['shed', 'Repair Committee']])
      expect(await rolesOf()).toMatchObject({ ben: ['Repair Committee'], cam: ['Repair Committee'], eli: ['Repair Committee', 'Compost Committee'], fay: ['Repair Committee'], dee: ['Tool Committee Head'], maya: ['President'] })
      expect(await onIt('shed')).toEqual(['ben', 'cam', 'eli', 'fay'])
      expect((await signals()).filter((one) => one === 'maya' || one === 'dee')).toEqual([])
    })

    it('keeps everybody of two that swap their names', async () => {
      await database.pool.query("update members_members set roles = '[\"Garden Committee\"]' where sub = 'ben'")
      await database.pool.query("update members_members set roles = '[\"Rose Garden Committee\"]' where sub = 'cam'")
      await goBy(committees({ garden: 'Garden Committee', 'rose-garden': 'Rose Garden Committee' }))
      await here()
      await goBy(committees({ garden: 'Rose Garden Committee', 'rose-garden': 'Garden Committee' }))
      await here()
      expect(await rolesOf()).toMatchObject({ ben: ['Rose Garden Committee'], cam: ['Garden Committee'] })
    })
  })

  describe('that is called as an office', () => {
    const OFFICES = all(
      committees({ tools: 'Tool Committee', junta: 'Junta Directiva' }),
      says('positions', [{ id: 'tesorera', title: 'Tesorera' }, { id: 'huerta-lead', title: 'Encargada de la Huerta' }]),
      says('bodies', [{ id: 'membership', name: 'Socias' }, { id: 'board', name: 'Junta Directiva', chair: 'Presidenta' }, { id: 'committee:tools', name: 'Tool Committee' }])
    )
    beforeEach(() => goBy(OFFICES))

    it.each(['Tesorera', 'TESORERAS', 'Encargada de la Huerta', 'huerta-lead', 'Junta Directiva', 'junta  directiva', 'Member of the Junta Directiva', 'Presidenta', 'Socias', 'President', 'Board', 'Officers'])('is refused: %s', async (name) => {
      const refused = await tell({ committee: { name }, created: true, joined: ['cam'] })
      expect(refused).toMatchObject({ code: 422, reason: 'NamedAsOffice' })
      expect(refused.message).toContain(name.replace(/\s+/g, ' '))
      expect(await rolesOf()).toMatchObject({ cam: [] })
      expect((await database.pool.query("select name from members_committees where name not in ('Tool Committee', 'Junta Directiva')")).rows).toEqual([])
    })

    it('is refused by what it goes by, too', async () => {
      expect(await tell({ committee: { id: 'tesorera', name: 'Flower Committee' }, created: true, joined: ['cam'] })).toMatchObject({ code: 422, reason: 'NamedAsOffice' })
      expect(await tell({ committee: { name: 'Comité de la Huerta' }, created: true, joined: ['cam'] })).toMatchObject({ code: 200 })
    })

    it('is asked about again where the documents can’t be read just now', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      app = await load({ ...environmentOf(OFFICES), FG_POLICY_PUBLIC_KEY: someoneElsesKey() })
      expect(await tell({ committee: { name: 'Flower Committee' }, created: true, joined: ['cam'] })).toMatchObject({ code: 503, reason: 'ServiceUnavailable' })
      // One in every language is told from them alone.
      expect(await tell({ committee: { name: 'President' }, created: true, joined: ['cam'] })).toMatchObject({ code: 422 })
    })

    it('puts nobody on it by the form or by a button, and takes whoever is on it off', async () => {
      await database.pool.query("update members_members set roles = '[\"Junta Directiva\"]' where sub = 'ben'")
      const offered = async (sub: string) => (await app.committeesOffered(app.here, (await app.findMember(TENANT, sub))!, 'en')).map(({ id, isOn, isOffice }) => [id, isOn, isOffice])
      expect(await offered('ben')).toEqual([['junta', true, true], ['tools', false, false]])
      const save = async (of: string, picked: string[]) => {
        signedIn = 'maya'
        const theirs = (await app.findMember(TENANT, of))!
        const form = new FormData()
        const drawn = await app.committeesOffered(app.here, theirs, 'en')
        for (const [name, value] of Object.entries({ whose: await idOf('maya'), drawn: app.standingKey(theirs), noted: app.saidOf(drawn), status: 'active', because: 'As voted' })) form.set(name, value)
        for (const one of picked) form.append('committees', one)
        return app.change({ tenant: `host~${TENANT}`, locale: 'en' }, await idOf(of), {}, form).catch((error: Error) => error.message)
      }
      expect(await save('cam', ['junta', 'tools'])).toMatchObject({ error: 'outdated' })
      expect(await rolesOf()).toMatchObject({ cam: [] })
      expect(await save('ben', ['junta', 'tools'])).toBe(`to /list/${await idOf('ben')}`)
      expect(await rolesOf()).toMatchObject({ ben: ['Junta Directiva', 'Tool Committee'] })
      expect(await save('ben', ['tools'])).toBe(`to /list/${await idOf('ben')}`)
      expect(await rolesOf()).toMatchObject({ ben: ['Tool Committee'] })
    })
  })

  it('that votes on who joins it says who does at its own meeting, and one that doesn’t say so does not', async () => {
    await goBy(all(committees({ tools: 'Tool Committee', compost: 'Compost Committee' }), says('bodies', [{ id: 'committee:tools', name: 'Tool Committee', joining: 'vote' }, { id: 'committee:compost', name: 'Compost Committee', joining: 'open' }])))
    const meeting = (body: string) => ({ body, name: 'Work day', heldOn: '2027-01-12', url: `${MEETINGS}/meetings/k7m2qp` })
    expect(await tell({ uid: 'a', meeting: meeting('committee:tools'), committee: TOOLS, joined: ['cam'], left: ['ben'] })).toMatchObject({ code: 200 })
    expect(await rolesOf()).toMatchObject({ ben: [], cam: ['Tool Committee'] })
    for (const [body, committee, more] of [
      ['committee:tools', { name: 'Compost Committee' }, {}],
      ['committee:compost', { name: 'Compost Committee' }, {}],
      ['committee:tools', TOOLS, { created: true }],
      ['executive', TOOLS, {}],
      ['officers', TOOLS, {}],
    ] as const) expect(await tell({ uid: 'b', meeting: meeting(body), committee, joined: ['maya'], ...more }), `${body} ${committee.name}`).toMatchObject({ code: 422, reason: 'NotTheirsToDecide' })
    expect(await tell({ uid: 'c', meeting: meeting('board'), committee: { name: 'Compost Committee' }, joined: ['maya'] })).toMatchObject({ code: 200 })
  })

  it('that was not on the form as it was drawn stays as it is on saving', async () => {
    // As that form was drawn, nothing could be read of a committee whose name doesn’t say that it is one.
    const circle = all(committees({ 'compost-circle': 'Compost Circle', tools: 'Tool Committee' }), says('positions', []))
    await goBy(circle)
    await database.pool.query("update members_members set roles = '[\"Compost Circle\", \"Tool Committee\"]' where sub = 'cam'")
    signedIn = 'maya'
    const theirs = (await app.findMember(TENANT, 'cam'))!
    const drawn = (await app.committeesOffered(app.here, theirs, 'en')).filter(({ id }) => id !== 'compost-circle')
    const form = new FormData()
    for (const [name, value] of Object.entries({ whose: await idOf('maya'), drawn: app.standingKey(theirs), noted: app.saidOf(drawn), status: 'probationary', because: 'As voted' })) form.set(name, value)
    expect(await app.change({ tenant: `host~${TENANT}`, locale: 'en' }, await idOf('cam'), {}, form).catch((error: Error) => error.message)).toBe(`to /list/${await idOf('cam')}`)
    expect((await app.findMember(TENANT, 'cam'))!).toMatchObject({ status: 'probationary', roles: ['Compost Circle'] })
  })
})
