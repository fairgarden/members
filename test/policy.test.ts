import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { and, eq } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toEntry } from '@fairgarden/policy/drizzle'
import { useDatabase } from './helpers/database'
import { hasOpa, organization, someoneElsesKey } from './helpers/organization'

const membership = { membership: { status: 'active', since: '2026-01-01T00:00:00.000Z', roles: ['steward'] } }
const TENANT = 'one.test'
/** The site of whoever comes by, as the modules `load` left have it. */
const siteOf = async () => {
  const { resolveSite } = await import('@fairgarden/members/lib/site')
  process.env.FG_MEMBERS_ID_URL ??= 'https://{tenant}/id'
  return resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))!
}
const input = (subject: string, client = 'events') => ({
  tenant: TENANT,
  user: { name: subject },
  client: { id: client, name: client },
  purpose: 'Release',
  claims: membership,
})

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  // Whatever a build left in .policy/, each test says which policy it means.
  Object.assign(process.env, env.FG_POLICY_BUNDLE || env.FG_POLICY_OPA_URL ? {} : { FG_POLICY_BUNDLE: 'none' }, env)
  return import('@fairgarden/members/lib/policy')
}

const recorded = async (subject: string, tenant = TENANT) => {
  const { db } = await import('@fairgarden/members/lib/db')
  const { policyDecisions } = await import('@fairgarden/members/lib/schema')
  return (
    await (await db())
      .select()
      .from(policyDecisions)
      .where(and(eq(policyDecisions.tenant, tenant), eq(policyDecisions.subject, subject)))
  ).map(toEntry)
}

const JOINING = 'org/fairgarden/membership/policies/joining/decision'

describe("the members service's decisions", () => {
  useDatabase()
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('release everything of a membership, and record what left without what was on offer', async () => {
    expect(await (await load()).decideRelease(input('m1'))).toEqual({ claims: membership, reasons: {} })
    const [entry] = await recorded('m1')
    expect(entry).toMatchObject({
      path: 'fairgarden/members/release',
      input: { tenant: TENANT, user: { name: 'm1' }, client: { id: 'events' }, purpose: 'Release' },
      result: { claims: membership },
      erased: ['/input/claims'],
      labels: { service: 'members', engine: 'builtin' },
    })
    expect(entry.input).not.toHaveProperty('claims')
    expect(await recorded('m1', 'other.test')).toEqual([])
  })

  it('record nothing of what the id service asks for itself, which goes on to nobody, but that it could not be decided', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const { decideRelease } = await load()
    // As the name tags page there asks, of every member at once; and as a member looks at what they would share.
    for (const purpose of ['Release', 'Preview']) expect(await decideRelease({ ...input('m10', 'fg-id-account'), purpose })).toEqual({ claims: membership, reasons: {} })
    expect(await recorded('m10')).toEqual([])
    await decideRelease({ ...input('m10'), purpose: 'Preview' })
    expect(await recorded('m10')).toMatchObject([{ input: { client: { id: 'events' } }, result: { claims: membership } }])

    // The rule breaks.
    let isFirst = true
    const broken = Object.defineProperty(input('m11', 'fg-id-account'), 'claims', {
      enumerable: true,
      get: () => {
        if (!isFirst) return membership
        isFirst = false
        throw new Error('no claims')
      },
    })
    expect(await decideRelease(broken)).toMatchObject({ claims: {}, reasons: { membership: expect.any(String) } })
    const [entry, ...others] = await recorded('m11')
    expect(entry).toMatchObject({ input: { client: { id: 'fg-id-account' } }, error: 'no claims' })
    expect(entry.input).not.toHaveProperty('claims')
    expect(others).toEqual([])
  })

  it('let anyone join where the organization says nothing of it, straight away, and record it once they ask', async () => {
    const policy = await load()
    const site = await siteOf()
    const anyone = { allowed: true, requirements: [], facts: [] }
    expect(await policy.decideAdmission(site, { sub: 'm5', purpose: 'Preview', facts: {} })).toEqual(anyone)
    // Nothing came of looking.
    expect(await recorded('m5')).toEqual([])
    expect(await policy.decideAdmission(site, { sub: 'm5', purpose: 'Join', facts: {} })).toEqual(anyone)
    expect(await recorded('m5')).toMatchObject([{ path: JOINING, input: { tenant: TENANT, purpose: 'Join', facts: {} }, labels: { engine: 'builtin' } }])
    expect(await policy.startingStatus(site)).toBe('active')
    expect(await policy.whoConfirms(site)).toBeUndefined()
  })

  it('leave confirming anything to an officer, where the organization says nothing of it', async () => {
    const policy = await load()
    const site = await siteOf()
    for (const roles of [['Officer'], ['gardener', 'officers'], ['President'], ['The Treasurer'], ['vice president']]) expect(await policy.mayConfirm(site, { sub: 'm6', roles }, 'Preview')).toBe(true)
    for (const roles of [[], ['Tool Committee Chair', 'Membership Secretary']]) expect(await policy.mayConfirm(site, { sub: 'm6', roles }, 'Confirm')).toBe(false)
    expect(await policy.isNobodyLeft(site, [[], ['Tool Committee Chair']])).toBe(true)
    expect(await policy.isNobodyLeft(site, [])).toBe(true)
    expect(await policy.isNobodyLeft(site, [['Tool Committee Chair'], ['President']])).toBe(false)
    // Somebody who is nothing to the organization is not asked about at all.
    expect(await recorded('m6')).toMatchObject([{ input: { facts: { roles: ['Tool Committee Chair', 'Membership Secretary'] } }, result: { allow: false } }])
  })

  const probationer = { sub: 'l1', roles: [], status: 'probationary' as const }
  const treasurer = { sub: 'l2', roles: ['Treasurer'], status: 'active' as const }

  it('show every member in good standing the list, where the organization says nothing of it, and record nothing', async () => {
    await load()
    const { listAnswerFor } = await import('@fairgarden/members/lib/list-access')
    const site = await siteOf()
    for (const member of [probationer, treasurer]) expect(await listAnswerFor(site, member, false)).toEqual({ isOpen: true })
    expect(await recorded('l2')).toEqual([])
  })

  /** The garden's documents, with one more: who sees the list. */
  const listing = (body: string) =>
    organization((documents) => {
      mkdirSync(path.join(documents, 'member-list'))
      writeFileSync(
        path.join(documents, 'member-list/member-list.rego'),
        `package handbook["maple-street-community-garden"].policies["member-list"]\n\nimport rego.v1\n\n# METADATA\n# title: Who sees the list of members\n# entrypoint: true\n# custom:\n#   kind: permission\n#   standard: membership.fairgarden.org/policies/member-list\n${body}\n`
      )
    })

  it.skipIf(!hasOpa)('show it to fewer, as the documents have it, and say why in their words', async () => {
    await load(listing('decision := {"allow": count(reasons) == 0, "reasons": reasons, "missing": []}\n\nreasons["settled"] := "Their probation is over." if input.facts["on-probation"]\n\nreasons["office"] := "They hold an office." if count(input.facts.roles) == 0'))
    const { listAnswerFor } = await import('@fairgarden/members/lib/list-access')
    const site = await siteOf()
    expect(await listAnswerFor(site, treasurer, false)).toEqual({ isOpen: true })
    expect(await listAnswerFor(site, probationer, false)).toEqual({ isOpen: false, reasons: expect.arrayContaining(['Their probation is over.', 'They hold an office.']) })
    // Whoever looks after the membership sees it whatever they say.
    expect(await listAnswerFor(site, probationer, true)).toEqual({ isOpen: true })
  })

  it.skipIf(!hasOpa)('show it to nobody who is not a member in good standing, whatever the documents say', async () => {
    await load(listing('decision := {"allow": true, "reasons": {}, "missing": []}'))
    const { listAnswerFor } = await import('@fairgarden/members/lib/list-access')
    const site = await siteOf()
    expect(await listAnswerFor(site, probationer, false)).toEqual({ isOpen: true })
    for (const member of [{ ...treasurer, status: 'lapsed' as const }, { ...treasurer, status: 'suspended' as const }, undefined]) {
      expect(await listAnswerFor(site, member, false)).toEqual({ isOpen: false, reasons: [] })
    }
  })

  it.skipIf(!hasOpa)('keep it closed where they ask for what is not known here, though they say yes', async () => {
    await load(listing('decision := {"allow": true, "reasons": {}, "missing": ["came-to-a-meeting"]}'))
    const { listAnswerFor } = await import('@fairgarden/members/lib/list-access')
    expect(await listAnswerFor(await siteOf(), treasurer, false)).toEqual({ isOpen: false })
  })

  it('keep it closed where they cannot be read, to an officer too: who looks after the membership is not known then either', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const policy = await load({ FG_POLICY_BUNDLE: '/nowhere/policies.tar.gz', FG_POLICY_ALLOW_UNSIGNED: 'true' })
    const { listAnswerFor } = await import('@fairgarden/members/lib/list-access')
    const site = await siteOf()
    expect(await listAnswerFor(site, treasurer, false)).toEqual({ isOpen: false })
    const officer = { sub: 'l3', roles: ['officer'], status: 'active' as const }
    expect(await listAnswerFor(site, officer, await policy.mayConfirm(site, officer, 'Preview'))).toEqual({ isOpen: false })
  })

  it('are no, where the policy cannot be evaluated, and are recorded as that', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const policy = await load({ FG_POLICY_BUNDLE: '/nowhere/policies.tar.gz', FG_POLICY_ALLOW_UNSIGNED: 'true' })
    const site = await siteOf()
    expect(await policy.decideAdmission(site, { sub: 'm3', purpose: 'Join', facts: {} })).toBeUndefined()
    expect(await policy.mayConfirm(site, { sub: 'm3', roles: ['officer'] }, 'Confirm')).toBe(false)
    // Which is not to say that nobody can.
    expect(await policy.isNobodyLeft(site, [['officer']])).toBe(false)
    expect(await policy.startingStatus(site)).toBe('probationary')
    const entries = await recorded('m3')
    expect(entries.map((entry) => entry.path).sort()).toEqual(['org/fairgarden/membership/policies/confirming/decision', JOINING])
    expect(entries.every(({ error }) => error)).toBe(true)
    // What a member agreed to share is this service's own, whatever the policy.
    expect(await policy.decideRelease(input('m3'))).toEqual({ claims: membership, reasons: {} })
  })

  it('go by an OPA server of the organization’s own, with its reasons for all there is to say', async () => {
    const server = http.createServer(async (req, res) => {
      let body = ''
      for await (const chunk of req) body += chunk
      res.setHeader('content-type', 'application/json')
      if (req.url === `/v1/data/${JOINING}`) return res.end(JSON.stringify({ result: { allow: JSON.parse(body).input.facts['vouched-by-member'] === true, reasons: { referred: 'A member refers them.' }, missing: [] } }))
      res.end('{}')
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const policy = await load({ FG_POLICY_OPA_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` })
    const site = await siteOf()
    expect(await policy.decideAdmission(site, { sub: 'm2', purpose: 'Join', facts: {} })).toEqual({
      allowed: false,
      requirements: [{ id: 'referred', words: 'A member refers them.', facts: [], met: false }],
      facts: [],
    })
    expect(await policy.decideAdmission(site, { sub: 'm2', purpose: 'Join', facts: { 'vouched-by-member': true } })).toMatchObject({ allowed: true })
    server.close()
  })

  describe.skipIf(!hasOpa)("from the organization's documents", () => {
    it('say what joining takes, and how far along somebody is before everything is known', async () => {
      const policy = await load(organization())
      const site = await siteOf()
      const stands = async (facts: Record<string, boolean | number>) => {
        const { allowed, requirements } = (await policy.decideAdmission(site, { sub: 'm7', purpose: 'Preview', facts }))!
        return [allowed, ...requirements.map(({ id, met }) => `${id}${met ? ' done' : ''}`)]
      }
      expect(await stands({})).toEqual([false, 'one-of-them', 'volunteered', 'vouched'])
      expect(await stands({ 'vouched-by-member': true })).toEqual([false, 'one-of-them', 'volunteered', 'vouched done'])
      // Known, and not enough: the rule says so only once it is told the rest.
      expect(await stands({ 'vouched-by-member': true, 'applicant-hours': 1 })).toEqual([false, 'one-of-them', 'volunteered', 'vouched done'])
      expect(await stands({ 'vouched-by-member': true, 'applicant-hours': 2 })).toEqual([false, 'one-of-them', 'volunteered done', 'vouched done'])
      expect(await stands({ 'vouched-by-member': true, 'is-who-it-is-for': true, 'applicant-hours': 2 })).toEqual([true, 'one-of-them done', 'volunteered done', 'vouched done'])

      const { requirements, facts } = (await policy.decideAdmission(site, { sub: 'm7', purpose: 'Preview', facts: {} }))!
      expect(requirements[0]).toEqual({ id: 'one-of-them', words: 'Somebody can belong only if they live in Minneapolis.', facts: ['is-who-it-is-for'], met: false })
      expect(facts.map(({ id, type }) => [id, type])).toEqual([['is-who-it-is-for', 'yes-no'], ['applicant-hours', 'number'], ['vouched-by-member', 'yes-no']])
      expect(await policy.whoConfirms(site)).toBe('the membership secretary')
      expect(await policy.startingStatus(site)).toBe('probationary')
    })

    it('are recorded as they were asked, with who said each thing', async () => {
      const policy = await load(organization())
      await policy.decideAdmission(await siteOf(), { sub: 'm8', purpose: 'Confirm', facts: { 'applicant-hours': 3 }, confirmed: { 'applicant-hours': 'secretary' } })
      const entries = await recorded('m8')
      expect(entries).toHaveLength(1)
      expect(entries[0]).toMatchObject({
        path: JOINING,
        input: { purpose: 'Confirm', facts: { 'applicant-hours': 3 }, confirmed: { 'applicant-hours': 'secretary' } },
        result: { allow: false, missing: ['is-who-it-is-for', 'vouched-by-member'] },
        labels: { engine: 'bundle' },
      })
    })

    it('are shown to anyone, without their numbers, and given to whoever has an opa of their own', async () => {
      const policy = await load(organization())
      const { engine, disclosure, pages } = await policy.policyForAnyone(await siteOf())
      expect(engine).toBe('bundle')
      expect(disclosure!.withheld).toBeUndefined()
      const packages = (id: string) => [`handbook.maple-street-community-garden.policies.${id}`]
      expect(pages).toMatchObject([
        { title: 'Becoming a member', cited: { in: 'bylaws', number: '2.1' }, words: expect.stringMatching(/^An applicant may become a member only if [\s\S]*vouched for the applicant\.$/), packages: packages('becoming-a-member') },
        { title: 'Members’ rights', cited: { in: 'bylaws', number: '2.2' }, words: expect.stringContaining('- be heard before'), packages: packages('members-rights') },
        // What somebody is asked is no secret, before they are.
        { title: 'The membership application', cited: { in: 'procedures', number: '1.1' }, words: expect.stringContaining('- Why do you want to be a member?'), packages: packages('membership-application') },
        { title: 'Who looks over somebody who asks to join', cited: { in: 'procedures', number: '1.2' }, words: expect.stringContaining('the membership secretary'), packages: packages('who-looks-over-an-applicant') },
        { title: 'What a newcomer is at first', cited: { in: 'procedures', number: '1.3' }, packages: packages('what-a-newcomer-is') },
      ])
      expect(disclosure!.layers.map(({ role }) => role)).toEqual(['organization'])
      const { revision, file } = (await policy.bundleShared(await siteOf()))!
      expect(revision).toBe(disclosure!.revision)
      expect(gunzipSync(file).toString('latin1')).toContain('only if they live in Minneapolis.')
    })

    it('decide, and are shown, as they were adopted since the service was deployed', async () => {
      const policy = await load(organization())
      const since = organization((documents) => {
        for (const file of ['page.md', 'becoming-a-member.rego']) {
          const at = path.join(documents, 'bylaws/membership/becoming-a-member', file)
          writeFileSync(at, readFileSync(at, 'utf8').replaceAll('at least 2 hours', 'at least 10 hours').replace('["applicant-hours"] >= 2', '["applicant-hours"] >= 10'))
        }
        const rights = path.join(documents, 'bylaws/membership/members-rights/members-rights.rego')
        writeFileSync(rights, readFileSync(rights, 'utf8').replace('# custom:\n', '# custom:\n#   withheld: true\n'))
      })
      const site = await siteOf()
      const enough = { sub: 'm9', purpose: 'Preview' as const, facts: { 'vouched-by-member': true, 'is-who-it-is-for': true, 'applicant-hours': 2 } }
      expect((await policy.decideAdmission(site, enough))!.allowed).toBe(true)

      const { policies } = await import('@fairgarden/members/lib/policy-deliveries')
      vi.spyOn(policies, 'sourceFor').mockResolvedValue({ engine: 'bundle', source: readFileSync(since.FG_POLICY_BUNDLE), whole: () => readFileSync(since.FG_POLICY_WHOLE_BUNDLE), publicKey: since.FG_POLICY_PUBLIC_KEY })
      const after = (await policy.decideAdmission(site, enough))!
      expect(after.requirements.filter(({ met }) => !met).map(({ words }) => words)).toEqual([expect.stringMatching(/^Volunteer a few more hours first/)])
      const { pages } = await policy.policyForAnyone(site)
      expect(pages.map(({ title }) => title)).toEqual(['Becoming a member', 'The membership application', 'Who looks over somebody who asks to join', 'What a newcomer is at first'])
      expect(pages[0].words).toContain('is at least 10 hours')
      // What was closed to everybody since is given to nobody.
      expect(gunzipSync((await policy.bundleShared(site))!.file).toString('latin1')).not.toContain('come to every meeting')
    })

    it('have nothing to give where there are none, and say no more than that where they cannot be read', async () => {
      const none = await load()
      expect(await none.policyForAnyone(await siteOf())).toEqual({ engine: 'builtin', pages: [] })
      expect(await none.bundleShared(await siteOf())).toBeUndefined()
      const refused = await load({ ...organization(), FG_POLICY_PUBLIC_KEY: someoneElsesKey() })
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(await refused.policyForAnyone(await siteOf())).toEqual({ engine: 'bundle', pages: [], unavailable: true })
    })
  })
})
