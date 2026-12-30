import { writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useServices, type Asked } from './helpers/asking'
import { onlyOneAtATime, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** What a meeting decided of who is on a committee, as the service that holds the meetings tells it. */

const TENANT = 'elm.example'
const MEETINGS = `https://${TENANT}/meetings`
const GARDEN = 'handbook["maple-street-community-garden"]'

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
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
  const [results, committees, members, rosters, site] = await Promise.all([
    import('@fairgarden/members/lib/committee-results'),
    import('@fairgarden/members/lib/committees'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/roster-reviews'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...results, ...committees, ...members, ...rosters, here: site.resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

/** A committee as a document has it. */
const written = (id: string, title: string) => (documents: string) =>
  writeFileSync(path.join(documents, `${id}.rego`), `# METADATA\n# title: ${title}\n# custom:\n#   committee: {id: ${id}, name: ${title}, purpose: "Turns the heaps, and gives out what comes of them."}\npackage ${GARDEN}.committees["${id}"]\n\nimport rego.v1\n\nid := "${id}"\n`)

describe('a result about a committee', () => {
  const database = useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  let services: Awaited<ReturnType<typeof useServices>>

  beforeAll(async () => {
    services = await useServices({ meetings: MEETINGS, procedure: `https://${TENANT}/procedure` })
  })
  beforeEach(async () => {
    services.publish()
    for (const table of ['members_committee_results', 'members_committees', 'members_changes', 'members_signals', 'members_members']) await database.pool.query(`delete from ${table}`)
    app = await load()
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

  const join = (sub: string, roles: string[], tenant = TENANT) => database.pool.query('insert into members_members (tenant, sub, name, roles) values ($1, $2, $2, $3)', [tenant, sub, JSON.stringify(roles)])
  const meeting = (heldOn = '2027-01-12') => ({ body: 'membership', name: 'Annual meeting', heldOn, url: `${MEETINGS}/meetings/k7m2qp` })
  const COMPOST = { name: 'Compost Committee' }
  const TOOLS = { id: 'tools', name: 'Tool Committee' }
  const tell = async (spec: Record<string, unknown>, as?: Asked, from = 'meetings') =>
    app.takeCommitteeResult(await services.request(from, TENANT, '/api/v1alpha1/committeeresults', 'fg-committee+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'CommitteeResult', spec }, as), `host~${TENANT}`, async (word) => word)
  const told = async (spec: Record<string, unknown>) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: meeting(), ...spec })
    const body = await response.json()
    expect(body, JSON.stringify(body)).toMatchObject({ kind: 'CommitteeResult' })
    return body.status
  }
  const rolesOf = async (): Promise<Record<string, string[]>> => {
    const { rows } = await database.pool.query('select sub, roles from members_members where tenant = $1 order by sub', [TENANT])
    return Object.fromEntries(rows.map(({ sub, roles }) => [sub, roles]))
  }
  const onIt = async (committee: string) => {
    const request = await services.request('meetings', TENANT, '/api/v1alpha1/rosterreviews', 'fg-roster+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'RosterReview', spec: { body: `committee:${committee}` } })
    return ((await (await app.reviewRoster(request, `host~${TENANT}`)).json()).status.people as { account: string }[]).map(({ account }) => account)
  }

  it('creates a committee that no document has yet, with whoever joined it', async () => {
    expect(await told({ committee: COMPOST, created: true, joined: ['cam', 'maya'] })).toEqual({ revision: 1, notMembers: [], committee: { id: 'compost', name: 'Compost Committee' } })
    expect(await rolesOf()).toEqual({ ben: ['Tool Committee'], cam: ['Compost Committee'], dee: ['Tool Committee Head'], maya: ['President', 'Compost Committee'] })
    // Beside the one that somebody is on by their roles alone.
    expect(await app.committeesHere(app.here)).toEqual([
      { id: 'compost', name: 'Compost Committee', does: null, joining: null, meets: null, isUnsaid: true },
      { id: 'tool', name: 'Tool Committee', does: null, joining: null, meets: null, isUnsaid: true },
    ])
    expect(await onIt('compost')).toEqual(['cam', 'maya'])
    const since = await app.sinceWhen(TENANT)
    expect(since({ id: 'compost', name: '' }, 'cam')).toEqual({ day: '2027-01-12', how: 'meeting', meeting: meeting() })
    // Each reads in what changed that a meeting did it, and signs in anew where it counts.
    const { rows } = await database.pool.query('select sub, through, meeting, changed_by from members_changes order by sub')
    expect(rows).toEqual(['cam', 'maya'].map((sub) => ({ sub, through: 'meeting', meeting: meeting(), changed_by: null })))
    expect((await database.pool.query('select sub from members_signals order by sub')).rows).toEqual([{ sub: 'cam' }, { sub: 'maya' }])
  })

  it('has somebody leave it who was on it before there was any of this, and leaves whoever heads it what they are', async () => {
    await told({ committee: TOOLS, left: ['ben', 'dee'] })
    expect(await rolesOf()).toMatchObject({ ben: [], dee: ['Tool Committee Head'] })
    expect((await database.pool.query('select sub, is_on, how, day::text from members_committee_steps order by at, sub')).rows).toEqual([
      { sub: 'ben', is_on: true, how: 'before', day: null },
      { sub: 'ben', is_on: false, how: 'meeting', day: '2027-01-12' },
      { sub: 'dee', is_on: false, how: 'meeting', day: '2027-01-12' },
    ])
  })

  it('takes the place of what was said before with a higher revision, and changes nothing with an older one or the same', async () => {
    await told({ committee: TOOLS, joined: ['cam', 'maya'], left: ['ben'] })
    expect(await rolesOf()).toMatchObject({ ben: [], cam: ['Tool Committee'], maya: ['President', 'Tool Committee'] })
    // It was not Maya who joined, and Ben never left.
    expect(await told({ revision: 3, committee: TOOLS, joined: ['cam'] })).toMatchObject({ revision: 3 })
    const right = { ben: ['Tool Committee'], cam: ['Tool Committee'], maya: ['President'] }
    expect(await rolesOf()).toMatchObject(right)
    expect(await told({ revision: 2, committee: TOOLS, joined: ['maya'] })).toMatchObject({ revision: 3 })
    expect(await told({ revision: 3, committee: TOOLS, joined: ['maya'] })).toMatchObject({ revision: 3 })
    expect(await rolesOf()).toMatchObject(right)
  })

  it('can have been about another committee, and one that was never there is gone', async () => {
    await told({ committee: COMPOST, created: true, joined: ['cam', 'ben'] })
    await told({ revision: 2, committee: { name: 'Seed Library Committee' }, created: true, joined: ['cam', 'ben'] })
    expect(await rolesOf()).toMatchObject({ cam: ['Seed Library Committee'], ben: ['Tool Committee', 'Seed Library Committee'] })
    expect((await app.committeesHere(app.here)).map(({ name }) => name)).toEqual(['Seed Library Committee', 'Tool Committee'])
  })

  it('holds from the day of its meeting: what was done since stays, whichever was told first', async () => {
    await told({ uid: 'later', committee: TOOLS, meeting: meeting('2027-03-09'), left: ['cam'] })
    await told({ uid: 'earlier', committee: TOOLS, meeting: meeting('2027-01-12'), joined: ['cam', 'maya'] })
    expect(await rolesOf()).toMatchObject({ cam: [], maya: ['President', 'Tool Committee'] })
    // And by hand, on a day that a meeting somewhere has had already.
    await told({ uid: 'tomorrow', committee: TOOLS, meeting: meeting('2999-01-01'), joined: ['cam'] })
    expect(await app.step(TENANT, TOOLS, 'cam', false, { how: 'self' })).toBe('done')
    expect(await rolesOf()).toMatchObject({ cam: [] })
  })

  it('holds for somebody it names once they are a member', async () => {
    expect(await told({ committee: COMPOST, created: true, joined: ['cam', 'nora'] })).toMatchObject({ notMembers: ['nora'] })
    await app.admitMember(TENANT, { sub: 'nora', email: 'nora@example.org', name: 'Nora', status: 'active' })
    expect((await app.findMember(TENANT, 'nora'))?.roles).toEqual(['Compost Committee'])
    expect(await onIt('compost')).toEqual(['cam', 'nora'])
  })

  it('is not told at the same moment as somebody it names is let in: one of the two finds what the other did', async () => {
    const undo = await onlyOneAtATime(database.pool)
    try {
      await app.admitMember(TENANT, { sub: 'nora', email: 'nora@example.org', name: 'Nora', status: 'active' })
      await told({ committee: COMPOST, created: true, joined: ['nora'] })
      expect((await app.findMember(TENANT, 'nora'))?.roles).toEqual(['Compost Committee'])
      await expect(join('zoe', [])).rejects.toThrow('zoe is changed beside')
    } finally {
      await undo()
    }
  })

  it('names for whoever comes after the meeting that decided each thing, however late it was told', async () => {
    const held = (name: string, heldOn: string) => ({ ...meeting(heldOn), name })
    await told({ uid: 'c', committee: TOOLS, meeting: held('In March', '2027-03-09'), joined: ['nora'] })
    await told({ uid: 'a', committee: COMPOST, meeting: held('In January', '2027-01-12'), joined: ['nora'] })
    await told({ uid: 'b', committee: TOOLS, meeting: held('In February', '2027-02-09'), left: ['nora'] })
    await app.admitMember(TENANT, { sub: 'nora', email: 'nora@example.org', name: 'Nora', status: 'active' })
    expect((await app.findMember(TENANT, 'nora'))?.roles).toEqual(['Compost Committee', 'Tool Committee'])
    const { rows } = await database.pool.query("select roles_before, roles, meeting->>'name' as at from members_changes where sub = 'nora' order by changed_at, id")
    expect(rows.map(({ roles_before: before, roles, at }) => [roles.filter((role: string) => !before.includes(role)), at])).toEqual([
      [['Compost Committee'], 'In January'],
      [['Tool Committee'], 'In March'],
    ])
  })

  it('leaves nothing of a committee that was never created after all', async () => {
    await told({ committee: COMPOST, created: true, joined: ['cam'] })
    await told({ revision: 2, committee: COMPOST })
    expect(await rolesOf()).toMatchObject({ cam: [] })
    expect((await app.committeesHere(app.here)).map(({ name }) => name)).toEqual(['Tool Committee'])
    // And there again where it was, as should have been said.
    await told({ revision: 3, committee: COMPOST, created: true })
    expect((await app.committeesHere(app.here)).map(({ name }) => name)).toEqual(['Compost Committee', 'Tool Committee'])
  })

  it.each(['President', 'the TREASURER', 'Officers', 'Executive Committee', 'Member of the Executive  Committee', 'The Board of Directors', 'Board Members', 'Tool Committee Head'])('is refused where the committee is called as an office: %s', async (name) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: meeting(), committee: { name }, created: true, joined: ['cam'] })
    expect(response.status).toBe(422)
    const { reason, message } = await response.json()
    expect([reason, message]).toEqual(['NamedAsOffice', `“${name.replace(/\s+/g, ' ')}” is the name of an office, and whoever was on a committee called so would have the rights of that. Offices are given in the id service alone. Give the committee another name.`])
    expect(await rolesOf()).toMatchObject({ cam: [] })
    // What was told of one before can be taken back all the same.
    await told({ revision: 2, committee: { name } })
    expect((await app.committeesHere(app.here)).map((one) => one.name)).toEqual(['Tool Committee'])
  })

  it.each(['executive', 'officers', 'committee:tools', 'committee:compost'])('is not for every body to decide: %s', async (body) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: { ...meeting(), body }, committee: TOOLS, joined: ['cam'] })
    expect([response.status, (await response.json()).reason]).toEqual([422, 'NotTheirsToDecide'])
    expect(await rolesOf()).toMatchObject({ cam: [] })
    await told({ meeting: { ...meeting(), body: 'board' }, committee: TOOLS, joined: ['cam'] })
    expect(await rolesOf()).toMatchObject({ cam: ['Tool Committee'] })
  })

  it.each([
    ['a committee’s name', { committee: { name: 'Seed\0 Committee' } }, 'spec.committee.name'],
    ['an account', { joined: ['cam', 'd\0ee'] }, 'spec.joined.1'],
    ['a meeting’s name', { meeting: { body: 'membership', name: 'Annual \0', heldOn: '2027-01-12', url: `${MEETINGS}/meetings/k7m2qp` } }, 'spec.meeting.name'],
    ['half of a character', { committee: { name: 'Seed \ud83c Committee' } }, 'spec.committee.name'],
  ])('is refused with what no text has: in %s', async (_, spec, at) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: meeting(), committee: TOOLS, ...spec })
    expect(response.status).toBe(422)
    expect((await response.json()).message).toContain(at)
  })

  it('is told by whoever holds the meetings alone, and of this site', async () => {
    const spec = { uid: 'k7m2qp.1', revision: 1, meeting: meeting(), committee: TOOLS, joined: ['cam'] }
    expect((await tell(spec, undefined, 'procedure')).status).toBe(403)
    expect((await tell(spec, { typ: 'fg-roster+jwt' })).status).toBe(401)
    expect((await tell(spec, { aud: 'https://oak.example' })).status).toBe(401)
    expect((await tell(spec, { signs: '{}' })).status).toBe(401)
    expect(await rolesOf()).toMatchObject({ cam: [] })
  })

  it.each([
    ['no uid', { uid: '' }, 'spec.uid'],
    ['no revision', { revision: 0 }, 'spec.revision'],
    ['a meeting on no day', { meeting: { ...meeting(), heldOn: '2027-02-30' } }, 'spec.meeting.heldOn'],
    ['minutes that are somewhere else', { meeting: { ...meeting(), url: 'https://elsewhere.example/k7m2qp' } }, 'spec.meeting.url'],
    ['minutes at an address that only begins the same', { meeting: { ...meeting(), url: `${MEETINGS}-and-more/k7m2qp` } }, 'spec.meeting.url'],
    ['a committee with no name', { committee: { id: 'tools' } }, 'spec.committee'],
    ['somebody who comes and goes at once', { joined: ['cam'], left: ['cam'] }, 'Nobody joins'],
    ['something else', { names: true }, 'spec.names'],
  ])('is refused with %s', async (_, spec, says) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: meeting(), committee: TOOLS, ...spec })
    expect(response.status).toBe(422)
    expect((await response.json()).message).toContain(says)
  })

  it.skipIf(!hasOpa)('is about the same committee once a document has it, by whatever name that is', async () => {
    await told({ committee: COMPOST, created: true, joined: ['cam'] })
    app = await load(organization(written('compost', 'Compost and Soil Committee')))
    expect((await app.committeesHere(app.here))[0]).toEqual({ id: 'compost', name: 'Compost and Soil Committee', does: 'Turns the heaps, and gives out what comes of them.', joining: null, meets: null })
    expect(await rolesOf()).toMatchObject({ cam: ['Compost and Soil Committee'] })
    expect(await onIt('compost')).toEqual(['cam'])
    expect((await app.sinceWhen(TENANT))({ id: 'compost', name: '' }, 'cam')).toMatchObject({ day: '2027-01-12' })
    // Over, as the documents have it no more.
    app = await load(organization(written('tools', 'Tool Committee')))
    expect((await app.committeesHere(app.here)).map(({ id }) => id)).toEqual(['tools'])
  })
})
