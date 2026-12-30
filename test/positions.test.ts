import { execFile } from 'node:child_process'
import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { promisify } from 'node:util'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onlyOneAtATime, ROOT, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'
import { keepsPositions, type Held } from './helpers/positions'

/** Who holds which position, which the id service keeps: handed over to it once, asked of it, and kept here for when it is away. */

const TENANT = 'elm.example'

const POSITIONS = `# METADATA
# title: The positions there are
package handbook["maple-street-community-garden"].policies.positions

import rego.v1

# METADATA
# title: The positions there are
# entrypoint: true
# custom:
#   kind: statement
#   terms:
#     - positions
#   standard: authorities.fairgarden.org/policies/positions
decision := {
	"statement": "The positions there are.",
	"terms": {"positions": [{"id": "water-committee-of-one", "title": "Water Committee", "elected": true}]},
	"missing": [],
}
`
const COMMITTEE = `# METADATA
# title: Compost Circle
# custom:
#   committee: {id: compost-circle, name: Compost Circle, purpose: "Turns the heap.", joining: open}
package handbook["maple-street-community-garden"].committees["compost-circle"]

import rego.v1
`

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, { FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_POLICY_BUNDLE: 'none' }, env)
  const [positions, members, membership, policy, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/positions'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/lib/policy'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...positions, ...members, ...membership, ...policy, site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

describe('who holds which position', () => {
  const database = useDatabase()
  let id: ReturnType<typeof keepsPositions>
  let warned: ReturnType<typeof vi.spyOn>
  beforeEach(async () => {
    id = keepsPositions()
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => (await id.answer(url, init)) ?? new Response('no', { status: 500 }))
    warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    for (const table of ['organizations', 'roll', 'members', 'position_sites', 'changes', 'signals', 'committees', 'emails']) await database.pool.query(`delete from members_${table}`)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const add = async (sub: string, ...roles: string[]) =>
    void (await database.pool.query('insert into members_members (tenant, sub, email, name, status, roles) values ($1, $2, $3, $4, $5, $6)', [TENANT, sub, `${sub}@example.com`, sub, 'active', JSON.stringify(roles)]))
  const rolesOf = async (sub: string) => (await database.pool.query('select roles, positions from members_members where sub = $1', [sub])).rows[0] as { roles: string[]; positions: { id: string }[] }
  /** Who is to be sent an email that something of theirs changed. */
  const emailed = async () => (await database.pool.query('select sub, about from members_emails order by sub')).rows.map(({ sub, about }) => [sub, about.what])
  const siteKept = async () => (await database.pool.query('select * from members_position_sites')).rows[0] as { handed_over_at: Date | null; asked_at: Date | null; next_at: Date; attempts: number } | undefined
  const minutesUntil = (day: Date) => Math.round((day.getTime() - Date.now()) / 60_000)
  const newcomer = (sub: string) => ({ sub, positionsAt: null })
  const holds = (account: string, title: string, more: Partial<Held> = {}): Held => ({ account, position: { id: title.toLowerCase().replaceAll(' ', '-'), title }, ...more })

  it('is handed over once, everybody’s that is no committee, and is asked for from then on', async () => {
    const app = await load()
    await add('ana', 'Treasurer', 'Tool Committee')
    await add('ben', 'Tool Committee Chair')
    await add('cam')
    await database.pool.query("insert into members_changes (tenant, sub, status_before, status, roles_before, roles, through, changed_at) values ($1, 'ana', 'active', 'active', '[]', '[\"Treasurer\"]', 'member', '2026-03-04T12:00:00Z')", [TENANT])
    await app.keepPositions(app.site, newcomer('ana'))

    expect(id.founded).toEqual([
      { account: 'ana', position: { id: 'treasurer', title: 'Treasurer' }, from: '2026-03-04' },
      { account: 'ben', position: { id: 'tool-committee-chair', title: 'Tool Committee Chair' }, from: null },
    ])
    // Whoever heads a committee is on it, whatever becomes of that.
    expect([await rolesOf('ana'), await rolesOf('ben'), await rolesOf('cam')]).toMatchObject([
      { roles: ['Treasurer', 'Tool Committee'], positions: [{ id: 'treasurer', from: '2026-03-04' }] },
      { roles: ['Tool Committee Chair', 'Tool Committee'], positions: [{ id: 'tool-committee-chair' }] },
      { roles: [], positions: [] },
    ])
    expect((await app.changesOf(TENANT, 'ben')).map(({ added, taken, through }) => [added, taken, through])).toEqual([[['Tool Committee'], [], 'id']])
    // It is what they were already.
    expect(await emailed()).toEqual([])
    expect(id.asked).toEqual([null])
    expect(minutesUntil((await siteKept())!.next_at)).toBe(24 * 60)

    // Nothing of it is sent, or asked, again the same day.
    await (await load()).keepPositions(app.site, { sub: 'ana', positionsAt: new Date() })
    expect(id.asked).toEqual([null])
    await database.pool.query("update members_position_sites set next_at = now() - interval '1 second'")
    id.held = [holds('ben', 'Tool Committee Chair')]
    await (await load()).keepPositions(app.site, { sub: 'ana', positionsAt: new Date() })
    expect([id.asked, (await rolesOf('ana')).roles]).toEqual([[null, null], ['Tool Committee']])
    // Ana holds none any more, which is news to her; Ben’s is as it was.
    expect(await emailed()).toEqual([['ana', 'membership']])
  })

  it('is handed over where there is nothing of it, too: there, that is when somebody may begin to write it down', async () => {
    const app = await load()
    await add('cam', 'Compost Committee')
    await app.keepPositions(app.site, newcomer('cam'))
    expect(id.founded).toEqual([])
    expect(await app.arePositionsKeptThere(TENANT)).toBe(true)
  })

  it('stays here, and is told to every service, where the id service is of a release that has none of it', async () => {
    const app = await load()
    id.is = 'older'
    await add('ana', 'Treasurer', 'Tool Committee')
    await app.keepPositions(app.site, newcomer('ana'))
    expect(await rolesOf('ana')).toEqual({ roles: ['Treasurer', 'Tool Committee'], positions: [] })
    expect(app.membershipClaim((await app.findMember(TENANT, 'ana'))!)).toMatchObject({ roles: ['Treasurer', 'Tool Committee'] })
    expect([(await siteKept())!.handed_over_at, minutesUntil((await siteKept())!.next_at)]).toEqual([null, 60])
    expect(warned).not.toHaveBeenCalled()

    // It is another release an hour later.
    id.is = 'here'
    await database.pool.query("update members_position_sites set next_at = now() - interval '1 second'")
    await (await load()).keepPositions(app.site, newcomer('ana'))
    expect(id.founded).toHaveLength(1)
    // It adds what it keeps to what a service is told: this one says the rest.
    expect(app.membershipClaim((await app.findMember(TENANT, 'ana'))!)).toMatchObject({ roles: ['Tool Committee'] })
  })

  it('stays as it is while the id service is away, which is asked again a while later, and later each time', async () => {
    const app = await load()
    await add('ana', 'Treasurer')
    id.is = 'away'
    for (const minutes of [1, 2, 4]) {
      await (await load()).keepPositions(app.site, newcomer('ana'))
      expect([await rolesOf('ana'), minutesUntil((await siteKept())!.next_at)]).toEqual([{ roles: ['Treasurer'], positions: [] }, minutes])
      await database.pool.query("update members_position_sites set next_at = now() - interval '1 second'")
    }
    id.is = 'here'
    await (await load()).keepPositions(app.site, newcomer('ana'))
    expect([(await rolesOf('ana')).positions, (await siteKept())!.attempts]).toMatchObject([[{ id: 'treasurer' }], 0])
    // What it said last holds while it can't be asked.
    id.is = 'away'
    await expect(app.askPositions(app.site)).rejects.toThrow(/502/)
    expect((await rolesOf('ana')).roles).toEqual(['Treasurer'])
  })

  it('is handed over without whoever the id service has no account of, and is not where it was before', async () => {
    const app = await load()
    await add('ana', 'Treasurer')
    await add('gus', 'Secretary')
    id.accounts = new Set(['ana'])
    expect(await app.handOver(app.site)).toBe('kept')
    expect(id.founded).toMatchObject([{ account: 'ana' }])

    // As with a database that was put back: it says that it knows already.
    await database.pool.query('delete from members_position_sites')
    expect(await app.handOver(app.site)).toBe('kept')
    expect(id.founded).toHaveLength(1)
  })

  it('has the meeting that decided it with it, where one did, and nobody is told of it from here', async () => {
    const app = await load()
    await add('ana', 'Tool Committee')
    await app.handOver(app.site)
    const meeting = { body: 'membership', name: 'Annual meeting', heldOn: '2027-01-12', url: 'https://elm.example/meetings/annual/minutes' }
    id.held = [holds('ana', 'Vice President', { from: '2027-01-12', until: '2028-01-11', meeting })]
    await app.askPositions(app.site)
    expect(await rolesOf('ana')).toEqual({ roles: ['Vice President', 'Tool Committee'], positions: [{ id: 'vice-president', title: 'Vice President', from: '2027-01-12', until: '2028-01-11', meeting }] })
    expect(await app.changesOf(TENANT, 'ana')).toMatchObject([{ added: ['Vice President'], taken: [], through: 'meeting', meeting }])
    expect((await database.pool.query('select * from members_signals')).rows).toEqual([])
    // The days alone can change, which is no change of what they are.
    id.held = [holds('ana', 'Vice President', { from: '2027-01-12', until: '2028-02-08', meeting })]
    await app.askPositions(app.site, ['ana'])
    expect((await rolesOf('ana')).positions).toMatchObject([{ until: '2028-02-08' }])
    expect(await app.changesOf(TENANT, 'ana')).toHaveLength(1)
    // What it is called changes with the documents, and is no change of theirs.
    id.held = [holds('ana', 'Vice President', { position: { id: 'vice-president', title: 'Second Chair' }, from: '2027-01-12', until: '2028-01-11', meeting })]
    await app.askPositions(app.site)
    expect((await rolesOf('ana')).roles).toEqual(['Second Chair', 'Tool Committee'])
  })

  it('goes by another name once the documents have it so, which is no news of anybody', async () => {
    const app = await load()
    await add('ana', 'Tool Committee')
    await app.handOver(app.site)
    const meeting = { body: 'membership', name: 'Annual meeting', heldOn: '2027-01-12', url: 'https://elm.example/meetings/annual/minutes' }
    const chair = holds('ana', 'Chair', { from: '2027-01-12', meeting })
    id.held = [chair, holds('ana', 'Treasurer')]
    await app.askPositions(app.site)
    const told = await app.changesOf(TENANT, 'ana')
    expect(told).toMatchObject([{ added: ['Chair', 'Treasurer'], through: 'meeting', meeting }])

    const renamed = { ...chair, position: { id: 'chair-of-the-board', title: 'Chair' } }
    id.held = [renamed, holds('ana', 'Treasurer')]
    await app.askPositions(app.site, ['ana'])
    expect(await rolesOf('ana')).toMatchObject({ roles: ['Chair', 'Treasurer', 'Tool Committee'], positions: [{ id: 'chair-of-the-board', title: 'Chair', from: '2027-01-12', meeting }, { id: 'treasurer' }] })
    expect(await app.changesOf(TENANT, 'ana')).toEqual(told)
    // Nor is the meeting of back then what took another away in the same breath.
    id.held = [{ ...chair, position: { id: 'chairperson', title: 'Chair' } }]
    await app.askPositions(app.site, ['ana'])
    expect(await app.changesOf(TENANT, 'ana')).toContainEqual(expect.objectContaining({ added: [], taken: ['Treasurer'], through: 'id', meeting: null }))
    // Another meeting that gives them the same again is not that one either.
    const later = { ...meeting, name: 'Special meeting', url: 'https://elm.example/meetings/special/minutes' }
    id.held = [{ ...chair, position: { id: 'chairperson', title: 'Chair' } }, holds('ana', 'Director', { meeting: later })]
    await app.askPositions(app.site, ['ana'])
    expect(await app.changesOf(TENANT, 'ana')).toContainEqual(expect.objectContaining({ added: ['Director'], through: 'meeting', meeting: later }))
  })

  it('can be called what another is, and each is there for itself', async () => {
    const app = await load()
    await add('ana')
    await app.handOver(app.site)
    const [ofAll, ofTools] = ['chair', 'tool-committee-chair'].map((name) => holds('ana', 'Chair', { position: { id: name, title: 'Chair' } }))
    id.held = [ofAll, ofTools]
    await app.askPositions(app.site)
    expect(await rolesOf('ana')).toMatchObject({ roles: ['Chair'], positions: [{ id: 'chair' }, { id: 'tool-committee-chair' }] })
    // What they are is said once, for as long as they hold either.
    id.held = [ofTools]
    await app.askPositions(app.site, ['ana'])
    expect(await rolesOf('ana')).toMatchObject({ roles: ['Chair'], positions: [{ id: 'tool-committee-chair' }] })
    id.held = []
    await app.askPositions(app.site, ['ana'])
    expect(await rolesOf('ana')).toEqual({ roles: [], positions: [] })
  })

  it('ends without the committee that is called the same, and the committee without it', async () => {
    const app = await load()
    const { step } = await import('@fairgarden/members/lib/committees')
    const TOOLS = { id: 'tool', name: 'Tool Committee' }
    await add('ana', 'Tool Committee')
    await add('ben', 'Tool Committee')
    await add('cam')
    await app.keepPositions(app.site, newcomer('ana'))
    id.held = ['ana', 'ben', 'cam'].map((account) => holds(account, 'Tool Committee'))
    for (const sub of ['ana', 'ben', 'cam']) await app.positionsChanged(app.site, sub)
    expect(await step(TENANT, TOOLS, 'ben', false, { how: 'self', by: 'ben' })).toBe('done')
    expect(await step(TENANT, TOOLS, 'ben', false, { how: 'self', by: 'ben' })).toBe('same')
    // The position is theirs still.
    expect(await rolesOf('ben')).toMatchObject({ roles: ['Tool Committee'], positions: [{ id: 'tool-committee' }] })
    id.held = []
    for (const sub of ['ana', 'ben', 'cam']) await app.positionsChanged(app.site, sub)
    expect([await rolesOf('ana'), await rolesOf('ben'), await rolesOf('cam')]).toEqual([{ roles: ['Tool Committee'], positions: [] }, { roles: [], positions: [] }, { roles: [], positions: [] }])
  })

  it('stays as it was said last while the documents can’t be asked there, which is asked about again', async () => {
    const app = await load()
    await add('ana', 'Treasurer')
    id.is = 'busy'
    // Not handed over: nothing was taken, and it is sent again.
    expect(await app.handOver(app.site)).toBe('away')
    await app.keepPositions(app.site, newcomer('ana'))
    expect([await rolesOf('ana'), (await siteKept())!.handed_over_at, minutesUntil((await siteKept())!.next_at)]).toEqual([{ roles: ['Treasurer'], positions: [] }, null, 1])
    const due = () => database.pool.query("update members_position_sites set next_at = now() - interval '1 second'")
    await due()
    id.is = 'here'
    await (await load()).keepPositions(app.site, newcomer('ana'))
    expect(id.founded).toHaveLength(1)

    // Nor is anything taken from anybody once it was, by whichever way it is asked.
    id.is = 'busy'
    id.held = []
    await due()
    await (await load()).keepPositions(app.site, { sub: 'ana', positionsAt: new Date() })
    await app.askAtOnce(app.site, 'ana')
    await expect(app.positionsChanged(app.site, 'ana')).rejects.toThrow(/503/)
    expect([(await rolesOf('ana')).roles, (await siteKept())!.attempts, minutesUntil((await siteKept())!.next_at)]).toEqual([['Treasurer'], 1, 1])
    await due()
    id.is = 'here'
    await (await load()).keepPositions(app.site, { sub: 'ana', positionsAt: new Date() })
    expect([(await rolesOf('ana')).roles, (await siteKept())!.attempts]).toEqual([[], 0])
  })

  it('says nothing here of somebody who is no member, whom the id service names all the same', async () => {
    const app = await load()
    await add('ana')
    await app.handOver(app.site)
    id.held = [holds('ana', 'Secretary'), holds('gone', 'Treasurer')]
    await app.askPositions(app.site)
    expect((await rolesOf('ana')).roles).toEqual(['Secretary'])
    expect((await database.pool.query('select sub from members_members')).rows).toEqual([{ sub: 'ana' }])
    await app.positionsChanged(app.site, 'gone')
    // Nor is it asked about them.
    expect(id.asked).toEqual([null])
  })

  it('is as it was asked last, whichever answer came last', async () => {
    const app = await load()
    await add('ana')
    let go = () => undefined as void
    const [slow, reached] = [new Promise<void>((resolve) => (go = resolve)), Promise.withResolvers<void>()]
    id.held = [holds('ana', 'Secretary')]
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
      const answer = (await id.answer(url, init))!
      reached.resolve()
      await slow
      return answer
    })
    const first = app.askPositions(app.site)
    await reached.promise
    vi.stubGlobal('fetch', async (url: string, init: RequestInit) => (await id.answer(url, init))!)
    id.held = [holds('ana', 'Treasurer')]
    await app.askPositions(app.site, ['ana'])
    go()
    await first
    expect((await rolesOf('ana')).roles).toEqual(['Treasurer'])
  })

  it('is asked of somebody new alone, and of nobody by a preview or while the organization is set up', async () => {
    const app = await load()
    await app.handOver(app.site)
    await database.pool.query("update members_position_sites set next_at = now() + interval '1 day'")
    await add('zoe')
    id.held = [holds('zoe', 'Secretary')]
    vi.stubEnv('VERCEL_ENV', 'preview')
    await app.keepPositions(app.site, newcomer('zoe'))
    vi.stubEnv('VERCEL_ENV', 'production')
    await database.pool.query("insert into members_organizations (tenant, organizer) values ($1, 'zoe')", [TENANT])
    await (await load()).keepPositions(app.site, newcomer('zoe'))
    expect(id.asked).toEqual([])
    await database.pool.query('update members_organizations set set_up_at = now()')
    await (await load()).keepPositions(app.site, newcomer('zoe'))
    expect([id.asked, (await rolesOf('zoe')).roles]).toEqual([[['zoe']], ['Secretary']])
  })

  it('keeps nothing of an answer that is none', async () => {
    const app = await load()
    await add('ana', 'Treasurer')
    await app.handOver(app.site)
    for (const answer of [{}, { status: {} }, { status: { holders: 'nobody' } }]) {
      vi.stubGlobal('fetch', async () => Response.json(answer))
      await expect(app.askPositions(app.site)).rejects.toThrow('did not say who holds what')
    }
    expect((await rolesOf('ana')).roles).toEqual(['Treasurer'])
  })

  it('is told apart of whoever is put on the list after that, and is to be given by hand', async () => {
    const app = await load()
    expect((await app.listing(app.site))(['Secretary', 'Tool Committee'])).toEqual({ roles: ['Secretary', 'Tool Committee'], positions: [] })
    await app.handOver(app.site)
    const listed = (await app.listing(app.site))(['Secretary', 'Tool Committee'])
    expect(listed).toEqual({ roles: ['Tool Committee'], positions: [{ title: 'Secretary', isUntold: true }] })
    expect(app.wordsOfListed(listed)).toEqual(['Secretary', 'Tool Committee'])
  })

  it('is refused by the command line, which adds a member with their committees', async () => {
    const app = await load()
    const added = async (sub: string, ...roles: string[]) => {
      const args = ['lib/cli.ts', 'members', 'add', '--tenant', TENANT, '--sub', sub, '--email', `${sub}@example.com`, ...roles.flatMap((role) => ['--role', role])]
      return promisify(execFile)(process.execPath, args, { cwd: ROOT }).then(({ stdout }) => stdout, (error: { stderr: string }) => error.stderr)
    }
    const undo = await onlyOneAtATime(database.pool)
    expect(await added('ana', 'Treasurer')).toContain('Added ana@example.com')
    await undo()
    await app.handOver(app.site)
    expect(await added('ben', 'Secretary', 'Tool Committee')).toContain('Secretary: positions are given in the id service')
    expect(await added('ben', 'Tool Committee')).toContain('Added ben@example.com')
    expect([(await rolesOf('ana')).roles, (await rolesOf('ben')).roles]).toEqual([['Treasurer'], ['Tool Committee']])
  })

  it.skipIf(!hasOpa)('goes by the documents of the organization, of what is a position and what a committee', async () => {
    const app = await load(
      organization((documents) => {
        writeFileSync(path.join(documents, 'positions.rego'), POSITIONS)
        writeFileSync(path.join(documents, 'compost-circle.committee.rego'), COMMITTEE)
      })
    )
    expect(await app.positionsSaid(app.site)).toEqual([{ id: 'water-committee-of-one', title: 'Water Committee' }])
    await add('ana', 'water committee', 'Compost Circle', 'Membership Secretary')
    await app.handOver(app.site)
    expect(id.founded).toMatchObject([{ position: { id: 'water-committee-of-one', title: 'Water Committee' } }, { position: { id: 'membership-secretary', title: 'Membership Secretary' } }])
    expect((await rolesOf('ana')).roles).toEqual(['Water Committee', 'Membership Secretary', 'Compost Circle'])
  })
})
