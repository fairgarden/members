import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useServices, type Asked } from './helpers/asking'
import { useDatabase } from './helpers/database'
import { hasOpa, organization, someoneElsesKey } from './helpers/organization'
import { all, GARDEN, rule, says, type Documents } from './helpers/rules'

/** What a meeting can have this service do, and what becomes of it, as the service that holds the meetings asks and tells it. */

const TENANT = 'elm.example'
const MEETINGS = `https://${TENANT}/meetings`

/** Whoever may let people in: the officers, and the committee that welcomes whoever is new. */
const CONFIRMING = says('confirming', 'membership.fairgarden.org/policies/confirming', 'permission', 'decision := {"allow": allow, "reasons": {}, "missing": []}\n\ndefault allow := false\n\nallow if {\n\tsome role in input.facts.roles\n\trole in {"President", "officers", "Welcoming Committee"}\n}')
const WELCOMING: Documents = (documents) =>
  writeFileSync(path.join(documents, 'welcoming.committee.rego'), `# METADATA\n# title: Welcoming Committee\n# custom:\n#   committee: {id: welcoming, name: Welcoming Committee, purpose: "Meets whoever is new."}\npackage ${GARDEN}.committees.welcoming\n\nimport rego.v1\n\nid := "welcoming"\n`)
/** Joining is for the members to say yes to, once somebody has been to a work day. */
const JOINING = all((documents) => rmSync(path.join(documents, 'bylaws/membership/becoming-a-member'), { recursive: true }), rule('joining', {
  title: 'Becoming a member',
  standard: 'membership.fairgarden.org/policies/joining',
  facts: { 'members-welcomed': { type: 'yes-no', label: 'the members welcomed them' }, 'came-to-a-meeting': { type: 'yes-no', label: 'they came to a meeting' } },
  asks: { welcomed: { by: ['members-welcomed'], is: 'facts["members-welcomed"] == true', reason: 'The members welcome somebody at a meeting.' }, came: { by: ['came-to-a-meeting'], is: 'facts["came-to-a-meeting"] == true', reason: 'Come to a meeting first.' } },
}))
/** Expelling somebody takes two thirds of the votes, and two weeks' notice. */
const EXPELLING = rule('ending-a-membership', {
  title: 'Ending a membership',
  standard: 'membership.fairgarden.org/policies/expulsion',
  facts: { 'votes-for': { type: 'number', label: 'the votes for it' }, 'votes-cast': { type: 'number', label: 'the votes cast' }, 'notice-given': { type: 'number', label: 'how long before they were told', unit: 'days' } },
  asks: {
    enough: { by: ['votes-for', 'votes-cast'], is: 'facts["votes-for"] * 3 >= facts["votes-cast"] * 2', reason: 'It takes two thirds of the votes.' },
    told: { by: ['notice-given'], is: 'facts["notice-given"] >= 14', reason: 'They hear of it two weeks before.' },
  },
})
const SUSPENDING = rule('suspending-rights', {
  title: 'Suspending somebody’s rights',
  standard: 'membership.fairgarden.org/policies/sanctions',
  facts: { heard: { type: 'yes-no', label: 'they were heard' } },
  asks: { heard: { by: ['heard'], is: 'facts.heard == true', reason: 'They speak for themselves first.' } },
})
const AT_ONCE = rule('in-an-emergency', {
  title: 'Suspending in an emergency',
  standard: 'membership.fairgarden.org/policies/emergency-suspension',
  facts: { 'immediate-risk': { type: 'yes-no', label: 'somebody is in danger' }, 'executive-approving': { type: 'number', label: 'the officers for it' } },
  asks: { risk: { by: ['immediate-risk'], is: 'facts["immediate-risk"] == true', reason: 'Only where somebody is in danger.' }, two: { by: ['executive-approving'], is: 'facts["executive-approving"] >= 2', reason: 'Two officers agree to it.' } },
})
const KINDS = says('kinds-of-member', 'membership.fairgarden.org/policies/tier', 'choice', 'decision := {"outcome": null, "label": null, "missing": []}', { 'voted-full': { type: 'yes-no', label: 'the members voted them in' } })
const QUORUM = rule('a-quorum', {
  title: 'A quorum',
  standard: 'meetings.fairgarden.org/policies/quorum',
  facts: { 'members-present': { type: 'number', label: 'the members present' } },
  asks: { there: { by: ['members-present'], is: 'facts["members-present"] >= 5', reason: 'Five members make a quorum.' } },
})
const WHOLE = [CONFIRMING, WELCOMING, JOINING, EXPELLING, SUSPENDING, AT_ONCE, KINDS, QUORUM]

const load = async (env: Record<string, string> = {}) => {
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
  const [actions, results, members, membership, holds, claims, rosters, hours, site] = await Promise.all([
    import('@fairgarden/members/lib/meeting-actions'),
    import('@fairgarden/members/lib/meeting-results'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/lib/holds'),
    import('@fairgarden/members/lib/committee-results'),
    import('@fairgarden/members/lib/roster-reviews'),
    import('@fairgarden/members/lib/people'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...actions, ...results, ...members, ...membership, ...holds, ...claims, ...rosters, ...hours, here: site.resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

/** What it is called, with what goes in it, as no words are read in a test. */
const say = async (word: string, args?: Record<string, unknown>) => (args ? `${word} ${Object.values(args).flat().join(' | ')}` : word)

const NOTHING_MISSING = { member: 'ben', because: 'As the members agreed.' }

describe.skipIf(!hasOpa)('what a meeting has this service do', () => {
  const database = useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  let services: Awaited<ReturnType<typeof useServices>>
  let written: Record<string, string>

  beforeAll(async () => {
    written = organization(all(...WHOLE))
    services = await useServices({ meetings: MEETINGS, procedure: `https://${TENANT}/procedure` })
  }, 60_000)
  beforeEach(async () => {
    services.publish()
    for (const table of ['members_emails', 'members_meeting_results', 'members_kept_documents', 'members_committee_results', 'members_committees', 'members_hours', 'members_changes', 'members_signals', 'members_applications', 'members_people', 'members_advisors', 'members_members', 'members_policy_decisions']) await database.pool.query(`delete from ${table}`)
    app = await load(written)
    await join('maya', 'active', ['President'])
    await join('ben')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const join = (sub: string, status = 'active', roles: string[] = [], tenant = TENANT) => database.pool.query('insert into members_members (tenant, sub, name, status, roles) values ($1, $2, $2, $3, $4)', [tenant, sub, status, JSON.stringify(roles)])
  const apply = (sub: string, name: string | null = sub) => app.applyToJoin(TENANT, { sub, email: `${sub}@example.org`, name })
  const meeting = (body = 'membership') => ({ body, name: 'Annual meeting', heldOn: '2027-01-12', url: `${MEETINGS}/meetings/k7m2qp` })
  const VOTE = { for: 9, against: 1, present: 11, entitled: 20 }
  const tell = async (spec: Record<string, unknown>, as?: Asked, from = 'meetings') =>
    app.takeMeetingResult(await services.request(from, TENANT, '/api/v1alpha1/meetingresults', 'fg-action+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'MeetingResult', spec }, { sub: String(spec.uid), ...as }), `host~${TENANT}`, say, () => undefined)
  /** Of a decision of the members, unless it says something else. */
  const told = async (spec: Record<string, unknown>) => {
    const response = await tell({ uid: 'k7m2qp.1', revision: 1, meeting: meeting(), ...spec })
    const body = await response.json()
    expect(body, JSON.stringify(body)).toMatchObject({ kind: 'MeetingResult' })
    return body.status
  }
  const listed = async (body: unknown, as?: Asked, from = 'meetings') => app.listMeetingActions(await services.list(from, TENANT, 'meetingactions', 'fg-action+jwt', { body }, as), `host~${TENANT}`, say)
  const offered = async (body: string): Promise<{ id: string; undo: boolean; asks: { name: string }[] }[]> => (await (await listed(body)).json()).items
  const row = async (sub: string) => (await database.pool.query('select status, held_until::text, roles from members_members where tenant = $1 and sub = $2', [TENANT, sub])).rows[0]
  const changes = async (sub: string) => (await app.changesOf(TENANT, sub)).map(({ statusBefore, status, because, until, through, by, meeting: at }) => [statusBefore, status, because, until, through, by.name, at?.name])
  const signals = async () => (await database.pool.query('select sub from members_signals order by sub')).rows.map(({ sub }) => sub)
  /** Who is to be sent an email, and about what. */
  const emailed = async () => (await database.pool.query('select sub, about from members_emails order by sub')).rows.map(({ sub, about }) => [sub, about.what])
  const ACCEPT = { action: 'accept-applicant', values: { applicant: 'ana', 'fact.came-to-a-meeting': 'yes' } }
  const HOLD = { action: 'put-on-hold', values: { ...NOTHING_MISSING, until: '2027-03-01', 'fact.heard': 'yes' } }
  const END = { action: 'end-membership', values: { ...NOTHING_MISSING, 'fact.notice-given': 21 }, vote: VOTE }

  describe('the list of what it can do', () => {
    it('is what the documents have the members decide, for a meeting of theirs, with whatever each of these asks', async () => {
      await apply('ana')
      await apply('zoe', null)
      const response = await listed('membership')
      expect(await response.json()).toEqual({
        apiVersion: 'members.fairgarden.org/v1alpha1',
        kind: 'MeetingActionList',
        metadata: {},
        items: [
          {
            id: 'accept-applicant',
            title: 'accept-applicant',
            undo: true,
            asks: [
              { name: 'applicant', kind: 'one-of', title: 'who', options: [{ value: 'ana', title: 'ana' }, { value: 'zoe', title: 'no-name' }] },
              { name: 'fact.came-to-a-meeting', kind: 'one-of', title: 'they came to a meeting', options: [{ value: 'yes', title: 'yes' }, { value: 'no', title: 'no' }], optional: true },
            ],
          },
          {
            id: 'put-on-hold',
            title: 'put-on-hold',
            undo: true,
            asks: [
              { name: 'member', kind: 'person', title: 'who' },
              { name: 'because', kind: 'words', title: 'why' },
              { name: 'until', kind: 'date', title: 'until', optional: true },
              { name: 'fact.heard', kind: 'one-of', title: 'they were heard', options: [{ value: 'yes', title: 'yes' }, { value: 'no', title: 'no' }], optional: true },
            ],
          },
          { id: 'take-off-hold', title: 'take-off-hold', undo: true, asks: [{ name: 'member', kind: 'person', title: 'who' }, { name: 'because', kind: 'words', title: 'why' }] },
          {
            id: 'end-membership',
            title: 'end-membership',
            undo: false,
            asks: [{ name: 'member', kind: 'person', title: 'who' }, { name: 'because', kind: 'words', title: 'why' }, { name: 'fact.notice-given', kind: 'amount', title: 'how long before they were told', unit: 'days', optional: true }],
          },
          {
            id: 'change-tier',
            title: 'change-tier',
            undo: true,
            asks: [
              { name: 'member', kind: 'person', title: 'who' },
              { name: 'status', kind: 'one-of', title: 'status-now', options: [{ value: 'active', title: 'active' }, { value: 'probationary', title: 'probationary' }] },
              { name: 'because', kind: 'words', title: 'why' },
            ],
          },
        ],
      })
      expect(response.headers.get('cache-control')).toBe('no-store')
    })

    it('has nobody’s address in it, and each name on one line', async () => {
      for (const [sub, name] of Object.entries({ address: 'em@example.org', blank: '\u200b \u2060', lines: ' A\nB\u202Egnp ', written: 'Em (em@example.org)' })) await apply(sub, name)
      const [{ asks }] = await offered('membership') as unknown as { asks: { options: { value: string; title: string }[] }[] }[]
      expect(Object.fromEntries(asks[0].options.map(({ value, title }) => [value, title]))).toEqual({ address: 'no-name', blank: 'no-name', lines: 'A Bgnp', written: 'no-name' })
      // The same of everybody who sits somewhere, as they are told of.
      await database.pool.query("update members_members set name = 'ben@example.org' where sub = 'ben'")
      await database.pool.query("update members_members set nickname = E'Maya\\nM.' where sub = 'maya'")
      expect((await app.rosterOf(app.here, 'membership')).people.map(({ account, name }) => [account, name])).toEqual([['maya', 'Maya M.'], ['ben', null]])
    })

    it('is for the officers what each of them may do by hand, and no rule has the members decide', async () => {
      await apply('ana')
      const mine = await offered('officers')
      expect(mine.map(({ id }) => id)).toEqual(['accept-applicant', 'put-on-hold', 'take-off-hold'])
      // At once, in an emergency: which is what the documents have them for.
      expect(mine[1].asks.map(({ name }) => name)).toEqual(['member', 'because', 'until', 'fact.immediate-risk'])
      expect((await offered('committee:welcoming')).map(({ id }) => id)).toEqual(['accept-applicant'])
    })

    it('says nothing of who is waiting to a body that may not know', async () => {
      await apply('ana')
      for (const body of ['board', 'committee:tools']) {
        const text = await (await listed(body)).text()
        expect(JSON.parse(text).items).toEqual([])
        expect(text).not.toContain('ana')
      }
    })

    it('is empty without documents, and is asked for again where they can’t be read', async () => {
      app = await load()
      expect(await offered('membership')).toEqual([])
      expect(await offered('officers')).toEqual([])
      expect(await told(HOLD)).toMatchObject({ state: 'Refused', reason: 'NotTheirsToDecide' })
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      app = await load({ ...written, FG_POLICY_PUBLIC_KEY: someoneElsesKey() })
      expect((await listed('membership')).status).toBe(503)
      expect((await tell({ uid: 'k7m2qp.2', revision: 1, meeting: meeting(), ...HOLD })).status).toBe(503)
      expect((await database.pool.query('select uid from members_meeting_results')).rows).toEqual([{ uid: 'k7m2qp.1' }])
    })
  })

  describe('whoever asks', () => {
    it('is the service that holds the meetings, for this site, just now, and nobody else', async () => {
      expect((await listed('membership', {}, 'procedure')).status).toBe(403)
      expect((await listed('membership', { aud: 'https://oak.example' })).status).toBe(401)
      expect((await listed('membership', { typ: 'fg-committee+jwt' })).status).toBe(401)
      expect((await listed('membership', { iat: Math.floor(Date.now() / 1000) - 600 })).status).toBe(401)
      expect((await listed('membership', { signs: 'meetingactions?body=membership' })).status).toBe(401)
      expect((await listed('the committee')).status).toBe(422)

      const spec = { uid: 'k7m2qp.1', revision: 1, meeting: meeting(), ...HOLD }
      expect((await tell(spec, {}, 'procedure')).status).toBe(403)
      expect((await tell(spec, { aud: 'https://oak.example' })).status).toBe(401)
      expect((await tell(spec, { signs: '{}' })).status).toBe(401)
      expect((await tell(spec, { sub: 'k7m2qp.2' })).status).toBe(403)
      const before = await services.request('meetings', TENANT, '/api/v1alpha1/meetingresults', 'fg-action+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'MeetingResult', spec }, { sub: spec.uid })
      await services.anotherKey('meetings')
      app = await load(written)
      expect((await app.takeMeetingResult(before, `host~${TENANT}`, say, () => undefined)).status).toBe(401)
      expect(await row('ben')).toMatchObject({ status: 'active' })
    })

    it('says something that can be read, about this site alone', async () => {
      const spec = { uid: 'k7m2qp.1', revision: 1, meeting: meeting(), ...HOLD }
      for (const wrong of [{ action: 'make-president' }, { values: 'ben' }, { values: { member: ['ben'] } }, { values: { member: 'ben\0' } }, { vote: { for: 3 } }, { vote: { ...VOTE, for: -1 } }, { vote: { for: 9, against: 3, present: 11, entitled: 20 } }, { vote: { ...VOTE, present: 21 } }, { approved: 'yes' }, { revision: 0 }, { meeting: { ...meeting(), url: 'https://oak.example/meetings' } }, { also: 1 }]) expect((await tell({ ...spec, ...wrong })).status, JSON.stringify(wrong)).toBe(422)
      await join('ola', 'active', [], 'oak.example')
      expect(await told({ ...HOLD, values: { ...HOLD.values, member: 'ola' } })).toMatchObject({ state: 'Refused', reason: 'NotAMember' })
      expect((await database.pool.query('select status from members_members where sub = $1', ['ola'])).rows).toEqual([{ status: 'active' }])
    })
  })

  describe('accepting somebody', () => {
    it('makes them a member as an officer would, and says in their record which meeting did', async () => {
      await apply('ana')
      expect(await told({ ...ACCEPT, vote: VOTE })).toEqual({ revision: 1, state: 'Done' })
      expect(await row('ana')).toEqual({ status: 'probationary', held_until: null, roles: [] })
      expect(await app.findApplication(TENANT, 'ana')).toBeUndefined()
      expect(await changes('ana')).toEqual([[null, 'probationary', null, null, 'meeting', null, 'Annual meeting']])
      expect(await emailed()).toEqual([['ana', 'welcome']])
      // As anything is that is decided of somebody.
      const { rows } = await database.pool.query("select input from members_policy_decisions where subject = 'ana' and input->>'purpose' = 'Confirm'")
      expect(rows.map(({ input }) => input)).toMatchObject([{ purpose: 'Confirm', user: { name: 'ana' }, facts: { 'members-welcomed': true, 'came-to-a-meeting': true }, confirmed: { 'members-welcomed': 'meeting:k7m2qp.1' } }])
      // Told again it is the same, whatever it says by then.
      expect(await told({ ...ACCEPT, values: { applicant: 'maya' } })).toEqual({ revision: 1, state: 'Done' })
      expect(await changes('ana')).toHaveLength(1)
    })

    it('is refused by what the documents ask of whoever joins, and says which policy that is, or what nobody said', async () => {
      await apply('ana')
      expect(await told(({ ...ACCEPT, values: { applicant: 'ana' } }))).toEqual({ revision: 1, state: 'Refused', reason: 'NotAllSaid', message: 'not-all-said they came to a meeting' })
      expect(await told({ ...ACCEPT, revision: 2, values: { applicant: 'ana', 'fact.came-to-a-meeting': 'no' } })).toEqual({
        revision: 2,
        state: 'Refused',
        reason: 'DocumentsSayNo',
        message: 'documents-say-no Come to a meeting first.',
        by: [{ policy: 'handbook.maple-street-community-garden.policies.joining', title: 'Becoming a member' }],
      })
      // The officers can look them over, but it is the members who welcome them.
      expect(await told({ ...ACCEPT, uid: 'officers.1', meeting: meeting('officers') })).toMatchObject({ state: 'Refused', reason: 'NotAllSaid', message: 'not-all-said the members welcomed them' })
      expect(await row('ana')).toBeUndefined()
      // What the meeting said of them is not kept, as nothing came of it.
      expect((await app.findApplication(TENANT, 'ana'))?.confirmed).toEqual({})
      // An officer said it since: then it is all there.
      await app.confirmFacts(TENANT, 'ana', 'maya', { 'came-to-a-meeting': true })
      expect(await told({ ...ACCEPT, revision: 3, values: { applicant: 'ana' } })).toEqual({ revision: 3, state: 'Done' })
    })

    it('does nothing for somebody whom an officer accepted this morning, and takes nothing back from them then', async () => {
      const asked = await apply('ana')
      await app.admitMember(TENANT, { ...asked, status: 'active' }, { asked: true })
      expect(await told(ACCEPT)).toEqual({ revision: 1, state: 'Done', reason: 'AlreadySo', message: 'already-so' })
      expect(await row('ana')).toMatchObject({ status: 'active' })
      expect(await told({ ...ACCEPT, revision: 2, values: {} })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ana')).toMatchObject({ status: 'active' })
      expect(await changes('ana')).toEqual([])
    })

    it('is refused for somebody who was a member and isn’t in good standing, and says which that is', async () => {
      for (const [status, reason, message] of [['lapsed', 'Lapsed', 'has-ended'], ['suspended', 'OnHold', 'is-suspended']]) {
        await join(status, status)
        expect(await told({ ...ACCEPT, uid: `${status}.1`, values: { ...ACCEPT.values, applicant: status } })).toEqual({ revision: 1, state: 'Refused', reason, message })
        expect(await row(status)).toMatchObject({ status })
      }
      expect(await told({ ...ACCEPT, values: { ...ACCEPT.values, applicant: 'ben' } })).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
    })

    it('is refused for somebody who isn’t waiting, is changing what they wrote, or has no address', async () => {
      expect(await told(ACCEPT)).toMatchObject({ state: 'Refused', reason: 'NotWaiting' })
      await apply('ana')
      await app.declineApplication(TENANT, 'ana')
      expect(await told({ ...ACCEPT, revision: 2 })).toMatchObject({ state: 'Refused', reason: 'NotWaiting' })
      await apply('ana')
      await database.pool.query('insert into members_answers (tenant, sub, answers) values ($1, $2, $3)', [TENANT, 'ana', '[]'])
      expect(await told({ ...ACCEPT, revision: 3 })).toMatchObject({ state: 'Refused', reason: 'StillChanging' })
      await database.pool.query('delete from members_answers')
      await app.changeClaims(TENANT, { sub: 'ana', at: new Date(), newerThan: () => ({ email: null, email_verified: false }) } as unknown as Parameters<typeof app.changeClaims>[1])
      expect(await told({ ...ACCEPT, revision: 4 })).toMatchObject({ state: 'Refused', reason: 'AddressUnproven' })
      expect(await row('ana')).toBeUndefined()
    })

    it('is taken back whole: they wait as they did, with what was confirmed of them', async () => {
      await app.applyToJoin(TENANT, { sub: 'ana', email: 'ana@example.org', name: 'Ana C.', toldAt: 1000 })
      await app.confirmFacts(TENANT, 'ana', 'maya', { 'came-to-a-meeting': true })
      await database.pool.query("insert into members_advisors (tenant, name, email, sub, since) values ($1, 'Ana C.', 'ana@example.org', 'ana', now())", [TENANT])
      const before = await app.findApplication(TENANT, 'ana')
      const { rows: people } = await database.pool.query('select told from members_people')
      await told(ACCEPT)
      expect((await database.pool.query('select sub from members_advisors')).rows).toEqual([])
      await database.pool.query('delete from members_signals')
      expect(await told({ ...ACCEPT, revision: 2, values: {} })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ana')).toBeUndefined()
      const after = await app.findApplication(TENANT, 'ana')
      expect(after).toEqual({ ...before, updatedAt: after!.updatedAt })
      expect((await database.pool.query('select told from members_people')).rows).toEqual(people)
      expect((await database.pool.query('select name, sub from members_advisors')).rows).toEqual([{ name: 'Ana C.', sub: 'ana' }])
      // They signed in somewhere as a member.
      expect(await signals()).toEqual(['ana'])
      // And it was right after all.
      expect(await told({ ...ACCEPT, revision: 3 })).toEqual({ revision: 3, state: 'Done' })
      expect(await row('ana')).toMatchObject({ status: 'probationary' })
    })

    it('can have been about somebody else', async () => {
      await apply('ana')
      await apply('zoe')
      await told(ACCEPT)
      expect(await told({ ...ACCEPT, revision: 2, values: { ...ACCEPT.values, applicant: 'zoe' } })).toEqual({ revision: 2, state: 'Done' })
      expect([await row('ana'), (await row('zoe'))?.status]).toEqual([undefined, 'probationary'])
      expect(await app.findApplication(TENANT, 'ana')).toBeDefined()
    })

    it('is held against the documents again as it is put right, by what was known of them then', async () => {
      const referral = await app.createReferral(TENANT, 'maya')
      await app.applyToJoin(TENANT, { sub: 'ana', email: 'ana@example.org', name: 'ana', referral: referral.id })
      await told(ACCEPT)
      // They hadn’t come after all; and nobody said; and they had.
      expect(await told({ ...ACCEPT, revision: 2, values: { applicant: 'ana', 'fact.came-to-a-meeting': 'no' } })).toMatchObject({ state: 'Refused', reason: 'DocumentsSayNo', message: 'documents-say-no Come to a meeting first.' })
      expect(await row('ana')).toBeUndefined()
      await told({ ...ACCEPT, revision: 3 })
      expect(await told({ ...ACCEPT, revision: 4, values: { applicant: 'ana' } })).toMatchObject({ state: 'Refused', reason: 'NotAllSaid' })
      expect(await row('ana')).toBeUndefined()
      await told({ ...ACCEPT, revision: 5 })
      // The vote, and who met: what they are stays, and what they did since is no matter, where it is right all the same.
      await database.pool.query("insert into members_hours (tenant, id, sub, day, minutes, what, kind) values ($1, gen_random_uuid(), 'ana', '2027-01-20', 60, 'Watering', 'open')", [TENANT])
      expect(await told({ ...ACCEPT, revision: 6, vote: VOTE })).toEqual({ revision: 6, state: 'Done' })
      expect(await told({ ...ACCEPT, revision: 7, vote: { ...VOTE, for: 1, against: 5 } })).toMatchObject({ state: 'Refused', reason: 'ChangedSince' })
      expect(await row('ana')).toMatchObject({ status: 'probationary' })
      // Another name for the meeting is one in the record.
      expect(await told({ ...ACCEPT, revision: 8, vote: VOTE, meeting: { ...meeting(), name: 'Special meeting' } })).toEqual({ revision: 8, state: 'Done' })
      expect(await changes('ana')).toEqual([[null, 'probationary', null, null, 'meeting', null, 'Special meeting']])
    })

    it('can be taken back once a later decision about them was', async () => {
      await apply('ana')
      await told(ACCEPT)
      const later = { ...HOLD, uid: 'later.1', values: { ...HOLD.values, member: 'ana' } }
      await told(later)
      expect(await told({ ...ACCEPT, revision: 2, values: {} })).toMatchObject({ reason: 'ChangedSince' })
      await told({ ...later, revision: 2, values: {} })
      expect(await told({ ...ACCEPT, revision: 3, values: {} })).toEqual({ revision: 3, state: 'Done' })
      expect(await row('ana')).toBeUndefined()
    })

    it('stays once something came of it, and says so; and what another meeting decided of them holds again', async () => {
      await apply('ana')
      await told(ACCEPT)
      const committees = await services.request('meetings', TENANT, '/api/v1alpha1/committeeresults', 'fg-committee+jwt', {
        apiVersion: 'members.fairgarden.org/v1alpha1',
        kind: 'CommitteeResult',
        spec: { uid: 'k7m2qp.2', revision: 1, meeting: meeting(), committee: { id: 'welcoming', name: 'Welcoming Committee' }, joined: ['ana'] },
      })
      expect((await app.takeCommitteeResult(committees, `host~${TENANT}`, say)).status).toBe(200)
      expect(await row('ana')).toMatchObject({ roles: ['Welcoming Committee'] })
      expect(await told({ ...ACCEPT, revision: 2, values: {} })).toMatchObject({ state: 'Done' })
      await told({ ...ACCEPT, revision: 3 })
      expect(await row('ana')).toMatchObject({ roles: ['Welcoming Committee'] })
      expect((await app.changesOf(TENANT, 'ana')).map(({ statusBefore, added }) => [statusBefore, added])).toEqual([['probationary', ['Welcoming Committee']], [null, []]])

      await database.pool.query("insert into members_hours (tenant, id, sub, day, minutes, what, kind) values ($1, gen_random_uuid(), 'ana', '2027-01-20', 60, 'Watering', 'open')", [TENANT])
      expect(await told({ ...ACCEPT, revision: 4, values: {} })).toEqual({ revision: 4, state: 'Refused', reason: 'ChangedSince', message: 'changed-since' })
      expect(await row('ana')).toMatchObject({ status: 'probationary' })
      // What was decided first is what holds.
      expect(await told({ ...ACCEPT, revision: 5 })).toEqual({ revision: 5, state: 'Done' })
    })
  })

  describe('suspending somebody', () => {
    it('is done with its reason and its end, and by the meeting', async () => {
      expect(await told(HOLD)).toEqual({ revision: 1, state: 'Done' })
      expect(await row('ben')).toEqual({ status: 'suspended', held_until: '2027-03-01', roles: [] })
      expect(await changes('ben')).toEqual([['active', 'suspended', 'As the members agreed.', '2027-03-01', 'meeting', null, 'Annual meeting']])
      expect(await signals()).toEqual(['ben'])
      expect(await told(HOLD)).toEqual({ revision: 1, state: 'Done' })
      expect(await changes('ben')).toHaveLength(1)
      // Put right before the email went: it is one, of what there is by then.
      await told({ ...HOLD, revision: 2, values: { ...HOLD.values, until: '2027-06-01' } })
      expect(await emailed()).toEqual([['ben', 'membership']])
    })

    it('is told them again once it is for longer, and as it ends, and not where only the reason is put right', async () => {
      const goes = () => database.pool.query('delete from members_emails')
      await told(HOLD)
      const longer = { ...HOLD.values, until: '2027-06-01' }
      for (const [revision, values, to] of [[2, longer, [['ben', 'membership']]], [3, { ...longer, because: 'As the minutes have it.' }, []]] as const) {
        await goes()
        await told({ ...HOLD, revision, values })
        expect(await emailed(), `${revision}`).toEqual(to)
      }
      await database.pool.query("update members_members set held_until = current_date where sub = 'ben'")
      // A preview can share this, and come by first: the email about it is the site's all the same.
      vi.stubEnv('VERCEL_ENV', 'preview')
      await app.endHolds(TENANT)
      vi.stubEnv('VERCEL_ENV', '')
      expect([(await row('ben')).status, await emailed()]).toEqual(['active', [['ben', 'membership']]])
      expect((await database.pool.query('select preview from members_emails')).rows).toEqual([{ preview: false }])
    })

    it('is refused by the documents, and says which of them', async () => {
      expect(await told({ ...HOLD, values: { ...HOLD.values, 'fact.heard': 'no' } })).toEqual({
        revision: 1,
        state: 'Refused',
        reason: 'DocumentsSayNo',
        message: 'documents-say-no They speak for themselves first.',
        by: [{ policy: 'handbook.maple-street-community-garden.policies.suspending-rights', title: 'Suspending somebody’s rights' }],
      })
      expect(await told({ ...HOLD, revision: 2, values: NOTHING_MISSING })).toMatchObject({ reason: 'NotAllSaid', message: 'not-all-said they were heard' })
      expect(await told({ ...HOLD, revision: 3, values: { member: 'ben', until: '2027-01-12', 'fact.heard': 'yes' } })).toMatchObject({ reason: 'NotAllSaid', message: 'not-all-said why | until' })
      // Not for a committee to decide, nor by fewer than it takes, or than there have to be.
      expect(await told({ ...HOLD, uid: 'c.1', meeting: meeting('committee:welcoming') })).toMatchObject({ reason: 'NotTheirsToDecide' })
      expect(await told({ ...HOLD, uid: 'm.2', vote: { ...VOTE, for: 4, against: 4 } })).toMatchObject({ reason: 'NotCarried' })
      expect(await told({ ...HOLD, uid: 'm.3', vote: { for: 3, against: 0, present: 4, entitled: 20 } })).toEqual({
        revision: 1,
        state: 'Refused',
        reason: 'DocumentsSayNo',
        message: 'documents-say-no Five members make a quorum.',
        by: [{ policy: 'handbook.maple-street-community-garden.policies.a-quorum', title: 'A quorum' }],
      })
      expect(await row('ben')).toMatchObject({ status: 'active' })
    })

    it('is what the executive does at once in an emergency, where enough of them are for it', async () => {
      const emergency = { ...HOLD, meeting: meeting('officers'), values: { ...NOTHING_MISSING, 'fact.immediate-risk': 'yes' } }
      expect(await told({ ...emergency })).toMatchObject({ state: 'Refused', reason: 'VoteNotCounted' })
      expect(await told({ ...emergency, revision: 2, vote: { for: 1, against: 0, present: 3, entitled: 3 } })).toMatchObject({ reason: 'DocumentsSayNo', message: 'documents-say-no Two officers agree to it.' })
      expect(await told({ ...emergency, revision: 3, vote: { for: 2, against: 0, present: 3, entitled: 3 } })).toEqual({ revision: 3, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: null })
    })

    it('is put right in one change, and taken back to what they were', async () => {
      await told(HOLD)
      // Longer; then only for another reason; and it was Maya; and nobody at all.
      expect(await told({ ...HOLD, revision: 2, values: { ...HOLD.values, until: '2027-06-01' } })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: '2027-06-01' })
      await told({ ...HOLD, revision: 3, values: { ...HOLD.values, until: '2027-06-01', because: 'As the minutes have it.' } })
      expect(await changes('ben')).toEqual([
        ['suspended', 'suspended', 'As the minutes have it.', '2027-06-01', 'meeting', null, 'Annual meeting'],
        ['active', 'suspended', 'As the members agreed.', '2027-03-01', 'meeting', null, 'Annual meeting'],
      ])
      await told({ ...HOLD, revision: 4, values: { ...HOLD.values, member: 'maya' } })
      expect([(await row('ben')).status, (await row('maya')).status]).toEqual(['active', 'suspended'])
      expect((await changes('ben'))[0]).toEqual(['suspended', 'active', null, null, 'meeting', null, 'Annual meeting'])
      expect(await told({ ...HOLD, revision: 3 })).toMatchObject({ revision: 4, state: 'Done' })
      expect(await told({ ...HOLD, revision: 5, values: {} })).toEqual({ revision: 5, state: 'Done' })
      expect(await row('maya')).toEqual({ status: 'active', held_until: null, roles: ['President'] })
      // Something it should never have done is put back as well where what is right is refused.
      await told({ ...HOLD, revision: 6 })
      expect(await told({ ...HOLD, revision: 7, values: { ...HOLD.values, 'fact.heard': 'no' } })).toMatchObject({ reason: 'DocumentsSayNo' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
    })

    it('stays where somebody changed it since', async () => {
      await told(HOLD)
      const now = await app.findMember(TENANT, 'ben')
      expect(await app.changeMembership(app.here, 'maya', 'ben', { status: 'lapsed', all: [], on: [], because: 'They moved away.' }, app.standingKey(now!))).toBe('done')
      expect(await told({ ...HOLD, revision: 2, values: {} })).toMatchObject({ state: 'Refused', reason: 'ChangedSince' })
      expect(await row('ben')).toMatchObject({ status: 'lapsed', held_until: null })
      // A hold by hand has no end, and one that is there already is only that.
      await app.changeMembership(app.here, 'maya', 'ben', { status: 'suspended', all: [], on: [], because: 'They are back.' }, app.standingKey((await app.findMember(TENANT, 'ben'))!))
      expect(await told({ ...HOLD, uid: 'k7m2qp.9', values: { ...NOTHING_MISSING, 'fact.heard': 'yes' } })).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
      expect(await told({ ...HOLD, uid: 'k7m2qp.9', revision: 2, values: {} })).toMatchObject({ state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'suspended' })
    })

    describe('once it is over, or was changed since', () => {
      const day = (from: number) => new Date(Date.now() + from * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const held = { ...meeting(), heldOn: day(-40) }
      const lift = async () => expect(await app.changeMembership(app.here, 'maya', 'ben', { status: 'active', all: [], on: [], because: 'It was settled.' }, app.standingKey((await app.findMember(TENANT, 'ben'))!))).toBe('done')
      const OTHERWISE = { ...HOLD.values, because: 'As the minutes have it.' }

      it('is put right in the record alone, where only its reason or its meeting is new, and nobody is suspended again', async () => {
        await told(HOLD)
        await lift()
        await database.pool.query('delete from members_signals')
        expect(await told({ ...HOLD, revision: 2, values: OTHERWISE })).toEqual({ revision: 2, state: 'Done' })
        expect(await told({ ...HOLD, revision: 3, values: OTHERWISE, vote: VOTE, meeting: { ...meeting(), name: 'Special meeting', heldOn: '2027-01-13' } })).toEqual({ revision: 3, state: 'Done' })
        expect(await told({ ...HOLD, revision: 4, values: { ...OTHERWISE, because: 'At last.' }, vote: VOTE, meeting: { ...meeting(), name: 'Special meeting' }, approved: true })).toEqual({ revision: 4, state: 'Done' })
        expect(await row('ben')).toMatchObject({ status: 'active' })
        expect(await signals()).toEqual([])
        expect(await changes('ben')).toEqual([
          ['suspended', 'active', 'It was settled.', null, 'member', 'maya', undefined],
          ['active', 'suspended', 'At last.', '2027-03-01', 'meeting', null, 'Special meeting'],
        ])
      })

      it('is the same where a later meeting ended it, or its day came', async () => {
        await told(HOLD)
        await told({ action: 'take-off-hold', uid: 'later.1', values: NOTHING_MISSING, meeting: { ...meeting(), name: 'February meeting', heldOn: '2027-02-09' } })
        expect(await told({ ...HOLD, revision: 2, values: OTHERWISE, approved: true })).toEqual({ revision: 2, state: 'Done' })
        expect(await row('ben')).toMatchObject({ status: 'active' })

        const until = { ...HOLD, uid: 'day.1', meeting: held, values: { ...HOLD.values, member: 'maya', until: day(1) } }
        await told(until)
        await database.pool.query("update members_members set held_until = current_date where sub = 'maya'")
        await app.endHolds(TENANT)
        expect(await told({ ...until, revision: 2, values: { ...until.values, because: 'As the minutes have it.' } })).toEqual({ revision: 2, state: 'Done' })
        expect(await row('maya')).toMatchObject({ status: 'active' })
        // It ended as was decided, so nobody changed anything since: it can have been for longer, or not at all.
        expect(await told({ ...until, revision: 3, values: { ...until.values, until: day(30) } })).toMatchObject({ revision: 3, state: 'Done' })
        expect(await row('maya')).toMatchObject({ status: 'suspended', held_until: day(30) })
        await database.pool.query("update members_members set held_until = current_date where sub = 'maya'")
        await app.endHolds(TENANT)
        expect(await told({ ...until, revision: 4, values: {} })).toEqual({ revision: 4, state: 'Done' })
        expect(await row('maya')).toMatchObject({ status: 'active' })
      })

      it('stays as people have it by now, where what it does is new', async () => {
        await told(HOLD)
        await lift()
        const because = { revision: 0, state: 'Refused', reason: 'ChangedSince', message: 'changed-since' }
        expect(await told({ ...HOLD, revision: 2, values: { ...HOLD.values, until: '2027-06-01' } })).toEqual({ ...because, revision: 2 })
        expect(await told({ ...HOLD, revision: 3, values: { ...HOLD.values, member: 'maya' } })).toEqual({ ...because, revision: 3 })
        expect(await told({ ...HOLD, revision: 4, values: {} })).toEqual({ ...because, revision: 4 })
        expect(await told({ ...HOLD, revision: 5, vote: { ...VOTE, for: 1, against: 5 } })).toEqual({ ...because, revision: 5 })
        expect([await row('ben'), await row('maya')]).toMatchObject([{ status: 'active' }, { status: 'active' }])
      })

      it('suspends nobody for a day that is over by then, and the record says from when to when it was', async () => {
        const over = { ...HOLD, meeting: held, values: { ...HOLD.values, until: day(-10) } }
        await join('cam', 'suspended')
        await database.pool.query("insert into members_changes (tenant, sub, status_before, status, roles_before, roles) values ($1, 'cam', 'probationary', 'suspended', '[]', '[]')", [TENANT])
        expect(await told(over)).toEqual({ revision: 1, state: 'Done' })
        expect(await row('ben')).toEqual({ status: 'active', held_until: null, roles: [] })
        expect(await signals()).toEqual([])
        expect(await changes('ben')).toEqual([['active', 'active', 'As the members agreed.', day(-10), 'meeting', null, 'Annual meeting']])
        // Whom somebody else had suspended is what they were before that: it was to be until then.
        expect(await told({ ...over, uid: 'cam.1', values: { ...over.values, member: 'cam' } })).toEqual({ revision: 1, state: 'Done' })
        expect(await row('cam')).toEqual({ status: 'probationary', held_until: null, roles: [] })
        // It is put right as any other: for longer, which has not come yet; and then for less.
        expect(await told({ ...over, revision: 2, values: { ...HOLD.values, until: day(10) } })).toEqual({ revision: 2, state: 'Done' })
        expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: day(10) })
        expect(await told({ ...over, revision: 3 })).toEqual({ revision: 3, state: 'Done' })
        expect(await row('ben')).toEqual({ status: 'active', held_until: null, roles: [] })
        expect((await changes('ben'))[0]).toEqual(['suspended', 'active', 'As the members agreed.', day(-10), 'meeting', null, 'Annual meeting'])
        // Where it was never decided, there was none.
        await told({ ...over, uid: 'maya.1', values: { ...over.values, member: 'maya' } })
        await told({ ...over, uid: 'maya.1', revision: 2, values: {} })
        expect(await changes('maya')).toEqual([])
      })
    })

    it('can be decided twice of one person: the record ends with what holds, and each can be taken back, the last first', async () => {
      const [first, second] = [{ ...HOLD, uid: 'a.1' }, { ...HOLD, uid: 'b.1', values: { ...HOLD.values, until: '2027-06-01' }, meeting: { ...meeting(), name: 'Second meeting' } }]
      for (const wasRight of [true, false]) {
        const at = wasRight ? 0 : 10
        await told({ ...first, revision: 1 + at })
        await told({ ...second, revision: 1 + at })
        expect(await told({ ...first, revision: 2 + at, values: {} })).toMatchObject({ reason: 'ChangedSince' })
        await told({ ...second, revision: 2 + at, values: {} })
        expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: '2027-03-01' })
        expect((await changes('ben'))[0]).toEqual(['suspended', 'suspended', null, '2027-03-01', 'meeting', null, 'Second meeting'])
        // Its reason is its own still, and not that of the later one.
        await told({ ...first, revision: 3 + at, values: { ...HOLD.values, because: 'One.' } })
        expect((await changes('ben'))[2]).toEqual(['active', 'suspended', 'One.', '2027-03-01', 'meeting', null, 'Annual meeting'])
        expect(await told({ ...first, revision: 4 + at, values: {} })).toEqual({ revision: 4 + at, state: 'Done' })
        expect(await row('ben')).toMatchObject({ status: 'active', held_until: null })
        await database.pool.query('delete from members_changes')
      }
      // One without an end before it; and one whose day came while the other held.
      const open = { ...first, uid: 'c.1', values: { ...NOTHING_MISSING, 'fact.heard': 'yes' } }
      await told(open)
      await told({ ...second, uid: 'd.1' })
      await told({ ...second, uid: 'd.1', revision: 2, values: {} })
      expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: null })
      expect((await changes('ben'))[0].slice(0, 4)).toEqual(['suspended', 'suspended', null, null])
      expect(await told({ ...open, revision: 2, values: {} })).toMatchObject({ state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'active' })

      await told({ ...first, uid: 'e.1' })
      await told({ ...second, uid: 'f.1' })
      await database.pool.query("update members_meeting_results set done = jsonb_set(done, '{before,heldUntil}', to_jsonb((current_date - 1)::text)) where uid = 'f.1'")
      expect(await told({ ...second, uid: 'f.1', revision: 2, values: {} })).toMatchObject({ state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'active', held_until: null })
      expect(await told({ ...first, uid: 'e.1', revision: 2, values: {} })).toMatchObject({ state: 'Done' })
    })

    it('ends by itself on its day, for whoever is asked about them and as anybody comes by', async () => {
      await database.pool.query("update members_members set status = 'probationary' where sub = 'ben'")
      const day = (from: number) => new Date(Date.now() + from * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
      const held = { ...meeting(), heldOn: day(-30) }
      await told({ ...HOLD, meeting: held, values: { ...HOLD.values, until: day(1) } })
      await app.endHolds(TENANT)
      expect(await row('ben')).toMatchObject({ status: 'suspended' })
      const onRoster = async () => (await app.rosterOf(app.here, 'membership')).people.map(({ account }) => account)
      expect(await onRoster()).toEqual(['maya'])
      // Its day has come.
      await database.pool.query('update members_members set held_until = current_date')
      expect(await onRoster()).toEqual(['ben', 'maya'])
      expect(await row('ben')).toEqual({ status: 'probationary', held_until: null, roles: [] })
      expect((await changes('ben'))[0]).toEqual(['suspended', 'probationary', null, null, 'meeting', null, 'Annual meeting'])
      await app.endHolds(TENANT)
      expect(await changes('ben')).toHaveLength(2)
      // The minutes are approved after that: nobody is suspended a second time.
      expect(await told({ ...HOLD, revision: 2, meeting: held, values: { ...HOLD.values, until: day(1) }, approved: true })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'probationary' })
    })
  })

  describe('ending a suspension', () => {
    const LIFT = { action: 'take-off-hold', values: NOTHING_MISSING }

    it('makes them what they were before it, and is put back with its end', async () => {
      await database.pool.query("update members_members set status = 'probationary' where sub = 'ben'")
      await told({ ...HOLD, uid: 'k7m2qp.0' })
      expect(await told(LIFT)).toEqual({ revision: 1, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'probationary', held_until: null })
      expect(await told(LIFT)).toEqual({ revision: 1, state: 'Done' })
      expect(await changes('ben')).toHaveLength(2)
      expect(await told({ ...LIFT, revision: 2, values: {} })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: '2027-03-01' })
      expect(await told({ ...LIFT, revision: 3 })).toEqual({ revision: 3, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'probationary' })
    })

    it('does nothing for somebody who isn’t suspended, and is not for whoever can suspend nobody', async () => {
      expect(await told(LIFT)).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
      expect(await told({ ...LIFT, uid: 'c.1', meeting: meeting('committee:welcoming') })).toMatchObject({ reason: 'NotTheirsToDecide' })
      expect(await told({ ...LIFT, uid: 'g.1', values: { ...NOTHING_MISSING, member: 'gone' } })).toMatchObject({ reason: 'NotAMember' })
      await database.pool.query("update members_members set status = 'lapsed' where sub = 'ben'")
      expect(await told({ ...LIFT, uid: 'l.1' })).toMatchObject({ reason: 'Lapsed' })
    })
  })

  describe('ending a membership', () => {
    it('waits for the minutes to be approved, and is for good then', async () => {
      expect(await told(END)).toEqual({ revision: 1, state: 'Waiting', reason: 'MinutesNotApproved', message: 'waits' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
      expect(await told({ ...END, revision: 2, approved: true })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'lapsed' })
      expect(await changes('ben')).toEqual([['active', 'lapsed', 'As the members agreed.', null, 'meeting', null, 'Annual meeting']])
      expect(await told({ ...END, revision: 3, values: {} })).toEqual({ revision: 3, state: 'Refused', reason: 'CannotBeUndone', message: 'cannot-be-undone' })
      expect(await row('ben')).toMatchObject({ status: 'lapsed' })
      expect(await told({ ...END, revision: 4, approved: true })).toEqual({ revision: 4, state: 'Done' })
    })

    it('goes by the documents of the day it was told, and not of the day the minutes were approved', async () => {
      await told(END)
      app = await load(organization(all(CONFIRMING, WELCOMING, JOINING, KINDS)))
      expect((await offered('membership')).map(({ id }) => id)).not.toContain('end-membership')
      expect(await told({ ...END, revision: 2, approved: true })).toEqual({ revision: 2, state: 'Done' })
      // By those, it is what an officer can do by hand.
      expect((await offered('officers')).map(({ id }) => id)).toEqual(['accept-applicant', 'put-on-hold', 'take-off-hold', 'end-membership'])
    }, 30_000)

    it('goes by the documents of the first time as it is put right too, also where they are here only as they were delivered', async () => {
      const before = written
      expect(await told({ ...END, vote: { for: 6, against: 5, present: 11, entitled: 20 } })).toMatchObject({ reason: 'DocumentsSayNo' })
      await database.pool.query('delete from members_kept_documents')
      // Three quarters by now, in a deployment that has the older ones beside it.
      const STRICTER = rule('ending-a-membership', {
        title: 'Ending a membership',
        standard: 'membership.fairgarden.org/policies/expulsion',
        facts: { 'votes-for': { type: 'number', label: 'the votes for it' }, 'votes-cast': { type: 'number', label: 'the votes cast' } },
        asks: { enough: { by: ['votes-for', 'votes-cast'], is: 'facts["votes-for"] * 4 >= facts["votes-cast"] * 3', reason: 'It takes three quarters of the votes.' } },
      })
      app = await load(organization(all(...WHOLE.filter((one) => one !== EXPELLING), STRICTER)))
      const right = { ...END, vote: { for: 7, against: 3, present: 11, entitled: 20 } }
      expect(await told({ ...right, revision: 2 })).toMatchObject({ reason: 'DocumentsSayNo', message: 'documents-say-no It takes three quarters of the votes.' })
      const [{ revision }] = (await database.pool.query("select documents as revision from members_meeting_results")).rows
      const [minified, whole] = [readFileSync(before.FG_POLICY_BUNDLE), readFileSync(before.FG_POLICY_WHOLE_BUNDLE)]
      await database.pool.query("insert into members_delivered_policies (tenant, base, version, adopted_at, revision, minified, whole) values ($1, 'another deployment', 1, now(), $2, $3, $4)", [TENANT, revision, minified, whole])
      expect(await told({ ...right, revision: 3 })).toMatchObject({ state: 'Waiting' })
      // What is only told now goes by what there is now.
      expect(await told({ ...right, uid: 'now.1' })).toMatchObject({ reason: 'DocumentsSayNo' })
      await database.pool.query('delete from members_delivered_policies')
    }, 30_000)

    it('is approved with another reason, whatever the documents say by then', async () => {
      await told(END)
      app = await load(organization(all(CONFIRMING, WELCOMING, JOINING, KINDS)))
      expect(await told({ ...END, revision: 2, values: { ...END.values, because: 'As the minutes have it.' }, approved: true })).toEqual({ revision: 2, state: 'Done' })
      expect(await changes('ben')).toEqual([['active', 'lapsed', 'As the minutes have it.', null, 'meeting', null, 'Annual meeting']])
    }, 30_000)

    it('is refused by the vote there was, by what nobody said, and for whoever is not the members', async () => {
      expect(await told({ ...END, vote: { for: 6, against: 4, present: 11, entitled: 20 } })).toEqual({
        revision: 1,
        state: 'Refused',
        reason: 'DocumentsSayNo',
        message: 'documents-say-no It takes two thirds of the votes.',
        by: [{ policy: 'handbook.maple-street-community-garden.policies.ending-a-membership', title: 'Ending a membership' }],
      })
      expect(await told({ ...END, revision: 2, vote: undefined })).toMatchObject({ reason: 'VoteNotCounted' })
      expect(await told({ ...END, revision: 3, values: NOTHING_MISSING })).toMatchObject({ reason: 'NotAllSaid', message: 'not-all-said how long before they were told' })
      expect(await told({ ...END, uid: 'o.1', meeting: meeting('officers') })).toMatchObject({ reason: 'NotTheirsToDecide' })
    })

    it('is nothing to do for one that ended, or somebody who is gone, and can be taken back while it waits', async () => {
      expect(await told(END)).toMatchObject({ state: 'Waiting' })
      expect(await told({ ...END, revision: 2, values: {} })).toEqual({ revision: 2, state: 'Done' })
      expect(await told({ ...END, revision: 3, values: {}, approved: true })).toEqual({ revision: 3, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
      await database.pool.query("update members_members set status = 'lapsed' where sub = 'ben'")
      expect(await told({ ...END, uid: 'l.1', approved: true })).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
      expect(await told({ ...END, uid: 'g.1', values: { ...END.values, member: 'gone' }, approved: true })).toMatchObject({ reason: 'NotAMember' })
    })

    it('can have been a suspension at first, which is over then', async () => {
      await told(HOLD)
      expect(await told({ ...END, revision: 2 })).toMatchObject({ state: 'Waiting' })
      expect(await row('ben')).toMatchObject({ status: 'active', held_until: null })
    })
  })

  describe('changing what kind of member somebody is', () => {
    const TIER = { action: 'change-tier', values: { ...NOTHING_MISSING, status: 'probationary' } }

    it('is done, put right, and taken back', async () => {
      expect(await told(TIER)).toEqual({ revision: 1, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'probationary' })
      expect(await told(TIER)).toEqual({ revision: 1, state: 'Done' })
      expect(await told({ ...TIER, revision: 2, values: { ...TIER.values, status: 'active' } })).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
      await told({ ...TIER, revision: 3 })
      expect(await told({ ...TIER, revision: 4, values: {} })).toEqual({ revision: 4, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
    })

    it('stays as an officer set it back, where only the reason is put right', async () => {
      await told(TIER)
      await app.changeMembership(app.here, 'maya', 'ben', { status: 'active', all: [], on: [], because: 'A mistake.' }, app.standingKey((await app.findMember(TENANT, 'ben'))!))
      expect(await told({ ...TIER, revision: 2, values: { ...TIER.values, because: 'For six months.' } })).toEqual({ revision: 2, state: 'Done' })
      expect(await row('ben')).toMatchObject({ status: 'active' })
      expect((await changes('ben'))[1].slice(0, 3)).toEqual(['active', 'probationary', 'For six months.'])
      // So is one that was so already, once it is no longer.
      expect(await told({ ...TIER, uid: 'so.1', values: { ...TIER.values, status: 'active' } })).toMatchObject({ reason: 'AlreadySo' })
      await told({ ...TIER, uid: 'other.1' })
      expect(await told({ ...TIER, uid: 'so.1', revision: 2, values: { ...TIER.values, status: 'active', because: 'Six months are over.' } })).toMatchObject({ state: 'Done', reason: 'AlreadySo' })
      expect(await row('ben')).toMatchObject({ status: 'probationary' })
    })

    it('is refused for one who is suspended, or whose membership ended, or who is gone; to one of no such kind; and to whoever the members don’t leave it to', async () => {
      expect(await told({ ...TIER, uid: 'g.1', values: { ...TIER.values, member: 'gone' } })).toMatchObject({ reason: 'NotAMember' })
      expect(await told({ ...TIER, uid: 'x.1', values: { ...TIER.values, status: 'suspended' } })).toMatchObject({ reason: 'NotAllSaid', message: 'not-all-said status-now' })
      expect(await told({ ...TIER, uid: 'o.1', meeting: meeting('officers') })).toMatchObject({ reason: 'NotTheirsToDecide' })
      expect(await told({ ...TIER, uid: 'v.1', vote: { for: 2, against: 0, present: 3, entitled: 20 } })).toMatchObject({ reason: 'DocumentsSayNo', by: [{ title: 'A quorum' }] })
      for (const [status, reason] of [['suspended', 'OnHold'], ['lapsed', 'Lapsed']]) {
        await database.pool.query('update members_members set status = $1 where sub = $2', [status, 'ben'])
        expect(await told({ ...TIER, uid: `${status}.1` })).toMatchObject({ state: 'Refused', reason })
      }
    })
  })

  describe('where nobody is left who can let people in', () => {
    const [ALL, MAYA] = ['nobody-left', { ...NOTHING_MISSING, member: 'maya' }]
    it('is done all the same, and says so for as long as it is', async () => {
      const hold = { ...HOLD, values: { ...HOLD.values, member: 'maya' } }
      expect(await told(hold)).toEqual({ revision: 1, state: 'Done', reason: 'NobodyLeft', message: ALL })
      expect(await told(hold)).toEqual({ revision: 1, state: 'Done', reason: 'NobodyLeft', message: ALL })
      expect(await row('maya')).toMatchObject({ status: 'suspended' })
      expect(await told({ ...hold, revision: 2, values: { ...hold.values, because: 'One.' } })).toMatchObject({ state: 'Done', reason: 'NobodyLeft' })
      // Somebody else is on the committee that can, by then.
      await join('cam', 'active', ['Welcoming Committee'])
      expect(await told({ ...hold, revision: 3, values: { ...hold.values, because: 'Two.' }, approved: true })).toEqual({ revision: 3, state: 'Done' })
    })

    it('says so of the end of a membership before that is done, and then', async () => {
      const end = { ...END, values: { ...END.values, member: 'maya' } }
      expect(await told(end)).toEqual({ revision: 1, state: 'Waiting', reason: 'NobodyLeft', message: 'nobody-left-then' })
      expect(await row('maya')).toMatchObject({ status: 'active' })
      expect(await told({ ...end, revision: 2, approved: true })).toEqual({ revision: 2, state: 'Done', reason: 'NobodyLeft', message: 'nobody-left-ended' })
    })

    it('says so where the last of them is taken off the committee that they could by', async () => {
      const decided = async (uid: string, revision: number, who: Record<string, string[]>) => {
        const spec = { uid, revision, meeting: meeting(), committee: { id: 'welcoming', name: 'Welcoming Committee' }, ...who }
        const request = await services.request('meetings', TENANT, '/api/v1alpha1/committeeresults', 'fg-committee+jwt', { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'CommitteeResult', spec })
        const { revision: held, reason, message } = (await (await app.takeCommitteeResult(request, `host~${TENANT}`, say)).json()).status
        return [held, reason, message]
      }
      const NOBODY = ['NobodyLeft', 'nobody-left-ended']
      expect(await decided('w.1', 1, { joined: ['ben'] })).toEqual([1, undefined, undefined])
      expect(await decided('w.2', 1, { left: ['ben'] })).toEqual([1, undefined, undefined])
      expect(await decided('w.2', 2, { joined: ['ben'] })).toEqual([2, undefined, undefined])
      await database.pool.query("delete from members_members where sub = 'maya'")
      expect(await decided('w.3', 1, { left: ['ben'] })).toEqual([1, ...NOBODY])
      expect((await row('ben')).roles).toEqual([])
      // The same again, until somebody can.
      expect(await decided('w.3', 1, { left: ['ben'] })).toEqual([1, ...NOBODY])
      expect(await decided('w.4', 1, { joined: ['cam'] })).toEqual([1, undefined, undefined])
      await join('cam', 'active', ['Welcoming Committee'])
      expect(await decided('w.3', 1, { left: ['ben'] })).toEqual([1, undefined, undefined])
      // Somebody whom it put there, and who wasn't meant to be.
      await database.pool.query("update members_members set status = 'lapsed' where sub = 'cam'")
      expect(await decided('w.5', 1, { joined: ['ben'] })).toEqual([1, undefined, undefined])
      expect(await decided('w.5', 2, {})).toEqual([2, ...NOBODY])
      // Whoever never could.
      expect(await decided('w.6', 1, { left: ['cam'] })).toEqual([1, undefined, undefined])
    })

    it('says nothing of it for anybody else, or where it isn’t done', async () => {
      expect(await told(HOLD)).toEqual({ revision: 1, state: 'Done' })
      expect(await told({ ...HOLD, uid: 'no.1', values: { ...HOLD.values, member: 'maya', 'fact.heard': 'no' } })).toMatchObject({ reason: 'DocumentsSayNo' })
      expect(await told({ action: 'change-tier', uid: 'tier.1', values: { ...MAYA, status: 'probationary' } })).toEqual({ revision: 1, state: 'Done' })
    })
  })

  it('has an organization without a meeting of its members leave to the board what the members would decide', async () => {
    const bodies = says('bodies', 'authorities.fairgarden.org/policies/bodies', 'statement', 'decision := {"statement": "Who meets.", "terms": {"bodies": [{"id": "board", "name": "Board of Directors"}, {"id": "officers", "name": "Officers"}]}, "missing": []}')
    app = await load(organization(all(...WHOLE, bodies)))
    expect((await offered('board')).map(({ id }) => id)).toEqual(['accept-applicant', 'put-on-hold', 'take-off-hold', 'end-membership', 'change-tier'])
    expect(await offered('membership')).toEqual([])
  }, 30_000)

  describe('told wrong, and then right', () => {
    const everything = async () => ({
      members: (await database.pool.query('select sub, status, held_until::text, roles from members_members order by sub')).rows,
      asking: (await database.pool.query('select sub, name, email, confirmed, declined_at is null as waits, referred_by from members_applications order by sub')).rows,
    })
    const short = ({ state, reason }: { state: string; reason?: string }) => [state, reason].filter(Boolean).join(' ')
    /** The officer, somebody of each standing, one whom an officer suspended, and two who ask to join. */
    const start = async () => {
      for (const table of ['meeting_results', 'changes', 'signals', 'applications', 'people', 'members', 'policy_decisions']) await database.pool.query(`delete from members_${table}`)
      await join('maya', 'active', ['President'])
      await join('ben')
      await join('cam', 'probationary')
      await join('dee', 'suspended')
      await join('eli', 'lapsed')
      await database.pool.query("insert into members_changes (tenant, sub, status_before, status, roles_before, roles, through, changed_by) values ($1, 'dee', 'probationary', 'suspended', '[]', '[]', 'member', 'maya')", [TENANT])
      await apply('ana')
      await apply('zoe', null)
    }
    /** Numbers that look like chance, and are the same each time. */
    const chance = (seed: number) => {
      let at = seed
      const next = () => ((at = (at * 1103515245 + 12345) % 2147483648) / 2147483648)
      return <T>(those: readonly T[]): T => those[Math.floor(next() * those.length)]
    }
    type Told = Record<string, unknown> & { values: Record<string, unknown> }
    /** All of these are told of one decision, one after the other: what there is then is what there would have been had the last one been told from the start, and so is the answer. */
    const isAsFromTheStart = async (those: readonly Told[]) => {
      await start()
      let answer = ''
      for (const [at, one] of those.entries()) answer = short(await told({ revision: at + 1, ...one }))
      const after = await everything()
      await start()
      const only = short(await told(those.at(-1)!))
      expect({ answer, ...after }, JSON.stringify(those)).toEqual({ answer: only, ...(await everything()) })
    }
    const NOT_CARRIED = { for: 1, against: 5, present: 11, entitled: 20 }
    const TOO_FEW = { for: 2, against: 0, present: 2, entitled: 20 }

    it('is as if it had been told right from the start, whichever one thing of it was wrong', async () => {
      const pick = chance(7)
      const others: Record<string, unknown[]> = {
        applicant: ['zoe', 'ana', 'nobody', 'ben', 'eli', 'dee'],
        member: ['ben', 'cam', 'dee', 'maya', 'eli'],
        because: ['Two.', 'One.', ''],
        until: ['2027-06-01', undefined, '2026-01-01'],
        'fact.heard': ['no', 'yes', undefined, 'maybe'],
        'fact.came-to-a-meeting': ['no', 'yes', undefined, 'maybe'],
        'fact.notice-given': [3, 21, 'soon'],
        status: ['active', 'probationary', 'suspended'],
      }
      const firsts: Told[] = [
        { ...ACCEPT, vote: VOTE },
        ACCEPT,
        { ...HOLD, vote: VOTE },
        { action: 'put-on-hold', values: { member: 'cam', because: 'One.', 'fact.heard': 'yes' } },
        { action: 'take-off-hold', values: { member: 'dee', because: 'One.' } },
        { action: 'change-tier', values: { member: 'ben', because: 'One.', status: 'probationary' } },
        END,
      ]
      const change = (one: Told): Told => {
        const name = pick(Object.keys(one.values))
        const value = pick(others[name])
        return pick([
          { ...one, values: Object.fromEntries(Object.entries({ ...one.values, [name]: value }).filter(([, is]) => is !== undefined)) },
          { ...one, values: Object.fromEntries(Object.entries({ ...one.values, [name]: value }).filter(([, is]) => is !== undefined)) },
          { ...one, vote: pick([VOTE, undefined, NOT_CARRIED, TOO_FEW]) },
          { ...one, meeting: meeting(pick(['membership', 'officers', 'committee:welcoming', 'board'])) },
        ])
      }
      for (let run = 0; run < 110; run += 1) {
        const those = [pick(firsts)]
        for (let more = pick([1, 2, 3, 4]); more > 0; more -= 1) those.push(change(those.at(-1)!))
        await isAsFromTheStart(those)
      }
    }, 120_000)

    it('is as if it had been told right from the start, also where all of it was wrong', async () => {
      const pick = chance(11)
      const who = () => ({ member: pick(['ben', 'cam', 'dee', 'maya', 'eli', 'gone']), because: pick(['One.', 'Two.']) })
      const any = (): Told => ({
        ...pick<() => Told>([
          () => ({ action: 'accept-applicant', values: { applicant: pick(['ana', 'ana', 'zoe', 'ben', 'nobody']), ...pick([{ 'fact.came-to-a-meeting': 'yes' }, { 'fact.came-to-a-meeting': 'no' }, {}]) } }),
          () => ({ action: 'put-on-hold', values: { ...who(), ...pick([{}, { until: '2027-03-01' }, { until: '2027-06-01' }]), ...pick([{ 'fact.heard': 'yes' }, { 'fact.heard': 'yes' }, {}]) } }),
          () => ({ action: 'take-off-hold', values: who() }),
          () => ({ action: 'change-tier', values: { ...who(), status: pick(['active', 'probationary']) } }),
          () => ({ action: 'end-membership', values: { ...who(), 'fact.notice-given': pick([21, 21, 3]) } }),
          () => ({ action: 'put-on-hold', values: {} }),
        ])(),
        vote: pick([undefined, VOTE, VOTE, NOT_CARRIED, TOO_FEW]),
        meeting: meeting(pick(['membership', 'membership', 'membership', 'officers', 'committee:welcoming'])),
      })
      for (let run = 0; run < 70; run += 1) {
        const those = Array.from({ length: pick([2, 3, 4, 5, 6]) }, any)
        await isAsFromTheStart(run % 3 === 0 ? [...those.slice(0, -1), { ...those.at(-1)!, approved: true }] : those)
      }
    }, 120_000)
  })

  it('puts right what was written down before it kept all that it does now', async () => {
    const before = () => database.pool.query("update members_meeting_results set done = done - 'after' - 'known' - 'left'")
    await apply('ana')
    expect(await told({ ...ACCEPT, uid: 'a.1', vote: VOTE })).toEqual({ revision: 1, state: 'Done' })
    expect(await told({ ...HOLD, uid: 'h.1', values: { ...HOLD.values, until: '2027-03-01' } })).toEqual({ revision: 1, state: 'Done' })
    await before()
    expect(await told({ ...ACCEPT, uid: 'a.1', revision: 2, vote: { ...VOTE, for: 8 } })).toEqual({ revision: 2, state: 'Done' })
    expect(await row('ana')).toMatchObject({ status: 'probationary' })
    expect(await told({ ...ACCEPT, uid: 'a.1', revision: 3, vote: { ...VOTE, for: 1, against: 8 } })).toMatchObject({ state: 'Refused', reason: 'NotCarried' })
    expect(await row('ana')).toBeUndefined()

    expect(await told({ ...HOLD, uid: 'h.1', revision: 2, values: { ...HOLD.values, until: '2027-04-01' } })).toEqual({ revision: 2, state: 'Done' })
    expect(await row('ben')).toMatchObject({ status: 'suspended', held_until: '2027-04-01' })
    await before()
    expect(await told({ ...HOLD, uid: 'h.1', revision: 3, values: {} })).toEqual({ revision: 3, state: 'Done' })
    expect(await row('ben')).toMatchObject({ status: 'active' })
  })

  it('keeps what it takes to put something back only until the minutes are approved', async () => {
    await apply('ana')
    await told(ACCEPT)
    const done = async () => (await database.pool.query('select done from members_meeting_results')).rows[0].done
    expect(await done()).toMatchObject({ is: 'accepted', application: { email: 'ana@example.org' } })
    expect(await told({ ...ACCEPT, revision: 2, approved: true })).toEqual({ revision: 2, state: 'Done' })
    expect(await done()).toEqual({ is: 'for-good' })
    expect(await told({ ...ACCEPT, revision: 3, values: {} })).toMatchObject({ state: 'Refused', reason: 'CannotBeUndone' })
    expect(await row('ana')).toMatchObject({ status: 'probationary' })
  })
})
