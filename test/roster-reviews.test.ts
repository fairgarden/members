import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useServices, type Asked } from './helpers/asking'
import { useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** Who sits on something, for whoever holds its meeting: by the documents, or by what a role is called. */

const TENANT = 'elm.example'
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
  return import('@fairgarden/members/lib/roster-reviews')
}

const DAY_MS = 24 * 60 * 60 * 1000
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS)

describe('a roster', () => {
  const database = useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  let services: Awaited<ReturnType<typeof useServices>>

  beforeAll(async () => {
    services = await useServices({ meetings: `https://${TENANT}/meetings`, procedure: `https://${TENANT}/procedure` })
  })
  beforeEach(async () => {
    services.publish()
    for (const table of ['members_members', 'members_roll']) await database.pool.query(`delete from ${table}`)
    await join('maya', ['President'], { nickname: 'Maya O.' })
    await join('ben', ['Secretary', 'Compost Turner'])
    await join('cam', ['Tool Committee Head', 'Compost Turner'])
    await join('dee', ['Tool Committee'], { status: 'probationary' })
    await join('eli', ['Tool Committee'], { status: 'suspended' })
    await join('fay', [])
    await database.pool.query('insert into members_members (tenant, sub, name, roles) values ($1, $2, $2, $3)', ['oak.example', 'gus', '["Tool Committee"]'])
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const join = (sub: string, roles: string[], { status = 'active', nickname = null as string | null, joinedAt = daysAgo(400) } = {}) =>
    database.pool.query('insert into members_members (tenant, sub, name, nickname, status, roles, joined_at) values ($1, $2, $2, $3, $4, $5, $6)', [TENANT, sub, nickname, status, JSON.stringify(roles), joinedAt])

  const reviewed = async (spec: Record<string, unknown>, as?: Asked) =>
    app.reviewRoster(await services.request('meetings', TENANT, '/api/v1alpha1/rosterreviews', 'fg-roster+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'RosterReview', spec }, as), `host~${TENANT}`)
  interface Seated {
    account: string
    name: string | null
    positions: string[]
    chairs: boolean
    keepsMinutes: boolean
    votes: boolean
  }
  const rosterOf = async (body: string): Promise<{ people: Seated[]; withoutAccount?: number }> => {
    const response = await reviewed({ body })
    expect(response.status).toBe(200)
    expect(response.headers.get('cache-control')).toBe('no-store')
    return (await response.json()).status
  }
  const people = async (body: string) => (await rosterOf(body)).people.map(({ account }) => account)
  const voters = async () => (await rosterOf('membership')).people.filter(({ votes }) => votes).map(({ account }) => account)

  describe('where no document says who sits where', () => {
    beforeEach(async () => {
      app = await load()
    })

    it('has whoever a role puts on a committee, and whoever heads it keeps its minutes too', async () => {
      const status = await rosterOf('committee:tools')
      expect(status).toEqual({
        people: [
          { account: 'cam', name: 'cam', positions: ['Tool Committee Head'], chairs: true, keepsMinutes: true, votes: true },
          { account: 'dee', name: 'dee', positions: ['Tool Committee'], chairs: false, keepsMinutes: false, votes: true },
        ],
      })
      await join('hal', ['Tool Committee Secretary'])
      expect((await rosterOf('committee:tools')).people.filter(({ keepsMinutes }) => keepsMinutes).map(({ account }) => account)).toEqual(['hal'])
    })

    it('has every member who is not on hold, by the name they go by, and counts who has no account', async () => {
      await database.pool.query(`insert into members_roll (tenant, name, claimed_by) values ($1, 'Nora', null), ($1, 'Otis', null), ($1, 'Fay', 'fay'), ('oak.example', 'Pia', null)`, [TENANT])
      const status = await rosterOf('membership')
      expect(status.withoutAccount).toBe(2)
      expect(JSON.stringify(status)).not.toMatch(/Nora|Otis|eli|Compost/)
      expect(status.people.map(({ account, name, positions, chairs, keepsMinutes }) => [account, name, positions, chairs, keepsMinutes])).toEqual([
        ['ben', 'ben', ['Secretary'], false, true],
        ['cam', 'cam', [], false, false],
        ['dee', 'dee', [], false, false],
        ['fay', 'fay', [], false, false],
        ['maya', 'Maya O.', ['President'], true, false],
      ])
    })

    it('has the officers as the executive committee, and nobody on a committee that nobody is on', async () => {
      expect(await people('executive')).toEqual(['ben', 'maya'])
      expect(await people('officers')).toEqual(['ben', 'maya'])
      expect(await people('board')).toEqual([])
      expect(await rosterOf('committee:compost')).toEqual({ people: [] })
      // One that is known by whoever heads it alone.
      await join('ivy', ['Compost Committee Chair'])
      expect(await people('committee:compost')).toEqual(['ivy'])
    })

    it('is for what people sit on, and for whoever plans meetings', async () => {
      expect((await reviewed({ body: 'tools' })).status).toBe(422)
      expect((await reviewed({ body: 'board', names: true })).status).toBe(422)
      expect((await reviewed({ body: 'board' }, { typ: 'fg-availability+jwt' })).status).toBe(401)
    })

    it('has no NUL in it, which no database keeps', async () => {
      const response = await reviewed({ body: 'committee:compost\0' })
      expect([response.status, (await response.json()).message]).toEqual([422, 'spec.body has a character that no text has.'])
    })
  })

  describe.skipIf(!hasOpa)('where the documents say', () => {
    const write = (documents: string, name: string, rego: string) => {
      mkdirSync(path.join(documents, name))
      writeFileSync(path.join(documents, name, `${name}.rego`), rego)
    }
    const policy = (name: string, kind: string, standard: string, facts: string, body: string) => `# METADATA
# title: ${name}
# custom:
#   policy:
#     facts:
${facts}
package ${GARDEN}.policies["${name}"]

import rego.v1

# METADATA
# title: ${name}
# entrypoint: true
# custom:
#   kind: ${kind}
#   standard: ${standard}
${body}
`

    const SEATS = policy(
      'seats',
      'statement',
      'authorities.fairgarden.org/policies/seats',
      '#       - {id: roles, type: choice, label: their roles}',
      `decision := {"statement": "Who sits on what.", "terms": {"bodies": bodies, "chairs": chairs, "keeps-minutes": keeps}}

seats := {"Compost Turner": ["committee:compost"], "Tool Committee Head": ["committee:tools", "board"], "Secretary": ["board"]}

bodies := [body | some role in input.facts.roles; some body in seats[role]]

chairs := ["committee:tools" | "Tool Committee Head" in input.facts.roles]

keeps := ["board" | "Secretary" in input.facts.roles]`
    )

    it('is who they say, and nothing is read off a name', async () => {
      app = await load(organization((documents) => write(documents, 'seats', SEATS)))
      expect(await rosterOf('committee:compost')).toEqual({
        people: [
          { account: 'ben', name: 'ben', positions: ['Compost Turner'], chairs: false, keepsMinutes: false, votes: true },
          { account: 'cam', name: 'cam', positions: ['Compost Turner'], chairs: false, keepsMinutes: false, votes: true },
        ],
      })
      expect(await people('committee:tools')).toEqual(['cam'])
      expect(await people('executive')).toEqual([])
      expect((await rosterOf('board')).people.map(({ account, chairs, keepsMinutes }) => [account, chairs, keepsMinutes])).toEqual([
        ['ben', false, true],
        ['cam', false, false],
      ])
      // Whoever heads it, and that nobody keeps its minutes, is theirs to say too.
      expect((await rosterOf('committee:tools')).people[0]).toMatchObject({ chairs: true, keepsMinutes: false })
    })

    it('is by the names of roles where they say other things alone, with the names they have for committees', async () => {
      const committee = `# METADATA\n# title: Seed Library\npackage ${GARDEN}.committees["seeds"]\n\nimport rego.v1\n\nid := "seeds"\n`
      app = await load(organization((documents) => writeFileSync(path.join(documents, 'seeds.rego'), committee)))
      await join('ivy', ['Seed Library'])
      expect(await people('committee:seeds')).toEqual(['ivy'])
      expect(await people('committee:tools')).toEqual(['cam', 'dee'])
      expect(await voters()).toEqual(['ben', 'cam', 'dee', 'fay', 'ivy', 'maya'])
    })

    const VOTING = (facts: string[], rules: string) =>
      policy(
        'who-may-vote',
        'permission',
        'membership.fairgarden.org/policies/voting',
        facts.map((fact) => `#       - ${fact}`).join('\n'),
        `decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

asked := {${facts.map((fact) => `"${/id: ([a-z-]+)/.exec(fact)![1]}"`).join(', ')}}

missing := [fact | some fact in asked; not fact in object.keys(input.facts)]

${rules}`
      )

    it('gives a vote to whoever has been a member for long enough', async () => {
      await join('ivy', [], { joinedAt: daysAgo(20) })
      await join('jo', [], { joinedAt: daysAgo(45) })
      const facts = ['{id: time-since-joined, type: number, label: the time since the member joined, unit: months}', '{id: present, type: yes-no, label: they are at the meeting}']
      app = await load(
        organization((documents) => write(documents, 'who-may-vote', VOTING(facts, 'reasons["been-a-member"] := "New members vote after a month." if input.facts["time-since-joined"] < 1\n\nreasons["there"] := "Come to the meeting." if not input.facts.present')))
      )
      expect(await voters()).toEqual(['ben', 'cam', 'dee', 'fay', 'jo', 'maya'])
    })

    it('and takes it from nobody for something that nobody told this service', async () => {
      const facts = ['{id: voting-member, type: yes-no, label: they are a voting member}', '{id: time-since-joined, type: number, label: the time since the member joined, unit: days}']
      const rules = 'reasons["kind"] := "Voting members vote." if input.facts["voting-member"] == false\n\nreasons["been-a-member"] := "New members vote after 30 days." if input.facts["time-since-joined"] < 30'
      await join('ivy', [], { joinedAt: daysAgo(20) })
      app = await load(organization((documents) => write(documents, 'who-may-vote', VOTING(facts, rules))))
      // One who joined lately has none whatever kind of member they are.
      expect(await voters()).toEqual(['ben', 'cam', 'dee', 'fay', 'maya'])
    })

    it('goes by good standing where the vote does, by the hours that are kept here', async () => {
      const standing = policy(
        'good-standing',
        'permission',
        'membership.fairgarden.org/policies/good-standing',
        '#       - {id: member-hours, type: number, label: the hours they volunteered, unit: hours}\n#       - {id: takes-part, type: yes-no, label: they take part}',
        `decision := {"allow": count(missing) + count(reasons) == 0, "reasons": reasons, "missing": missing}

missing := [fact | some fact in ["member-hours", "takes-part"]; not fact in object.keys(input.facts)]

reasons["hours"] := "A member gives 6 hours." if input.facts["member-hours"] < 6

reasons["part"] := "A member takes part." if input.facts["takes-part"] == false`
      )
      app = await load(
        organization((documents) => {
          write(documents, 'good-standing', standing)
          write(documents, 'who-may-vote', VOTING(['{id: in-good-standing, type: yes-no, label: they are in good standing}'], 'reasons["standing"] := "Members in good standing vote." if input.facts["in-good-standing"] == false'))
        })
      )
      await database.pool.query(`insert into members_hours (tenant, id, sub, day, minutes, kind, what) values ($1, gen_random_uuid(), 'cam', current_date - 5, 400, 'work', 'Mended the tool shed'), ($1, gen_random_uuid(), 'dee', current_date - 5, 60, 'work', 'Swept')`, [TENANT])
      // Nobody can tell here who takes part, so that takes nobody's vote; the hours do.
      expect(await voters()).toEqual(['cam'])
    })
  })
})
