import { execFileSync, spawnSync } from 'node:child_process'
import { generateKeyPairSync } from 'node:crypto'
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { gunzipSync } from 'node:zlib'
import { and, eq } from 'drizzle-orm'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { toEntry } from '@fairgarden/policy/drizzle'
import { ROOT, useDatabase } from './helpers/database'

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

const applying = (subject: string, overrides: Record<string, unknown> = {}) => ({
  tenant: TENANT,
  user: { name: subject },
  purpose: 'Join' as const,
  applicant: {
    email: `${subject}@example.com`,
    email_verified: true,
    name: null,
    residential_address: { country: 'US', region: 'MN', postal_code: '55401' },
  },
  ...overrides,
})

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) {
    if (key.startsWith('FG_POLICY_') || key === 'FG_MEMBERS_POLICY_PACKAGE') delete process.env[key]
  }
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

describe("the members service's own policy", () => {
  useDatabase()
  afterEach(() => {
    vi.restoreAllMocks()
  })

  it('releases everything by default, and records what left without what was on offer', async () => {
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

  it('can keep claims from a service, and say why', async () => {
    const server = http.createServer(async (req, res) => {
      let body = ''
      for await (const chunk of req) body += chunk
      const { input: asked } = JSON.parse(body)
      res.setHeader('content-type', 'application/json')
      res.end(
        JSON.stringify({
          result:
            asked.client.id === 'events'
              ? { claims: asked.claims, reasons: {} }
              : { claims: {}, reasons: { membership: 'Only Events can see your membership.' } },
        })
      )
    })
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve))
    const policy = await load({ FG_POLICY_OPA_URL: `http://127.0.0.1:${(server.address() as AddressInfo).port}` })
    expect(await policy.decideRelease(input('m2', 'events'))).toEqual({ claims: membership, reasons: {} })
    expect(await policy.decideRelease(input('m2', 'gallery'))).toEqual({
      claims: {},
      reasons: { membership: 'Only Events can see your membership.' },
    })
    expect((await recorded('m2')).map((entry) => entry.labels.engine)).toEqual(['server', 'server'])
    server.close()
  })

  it('releases nothing when the policy cannot be evaluated, and records that', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const policy = await load({ FG_POLICY_BUNDLE: '/nowhere/policies.tar.gz', FG_POLICY_ALLOW_UNSIGNED: 'true' })
    const { claims, reasons } = await policy.decideRelease(input('m3'))
    expect(claims).toEqual({})
    expect(reasons.membership).toBeTruthy()
    const [entry] = await recorded('m3')
    expect(entry.error).toBeTruthy()

    // Nobody joins, and signing in asks only for what membership needs.
    expect(await policy.decideAdmission(applying('m3'))).toEqual({
      allowed: false,
      status: 'active',
      reasons: { policy: 'Joining is unavailable right now. Try again later.' },
    })
    expect(await policy.requestedScopes(TENANT)).toEqual(['openid', 'email', 'profile'])
  })

  it('lets anyone join by default, straight away, and asks only for what membership needs', async () => {
    const policy = await load()
    expect(await policy.decideAdmission(applying('m5'))).toEqual({ allowed: true, status: 'active', reasons: {} })
    expect(await policy.requestedScopes(TENANT)).toEqual(['openid', 'email', 'profile'])
    // Who they are, beyond their sub, and where they live are not kept in the record.
    const [entry] = await recorded('m5')
    expect(entry).toMatchObject({
      path: 'fairgarden/members/admit',
      erased: ['/input/applicant/email', '/input/applicant/name', '/input/applicant/residential_address'],
    })
    expect((entry.input as { applicant: object }).applicant).toEqual({ email_verified: true })
  })

  it('lets nobody join without a verified email address, and says which is missing', async () => {
    const policy = await load()
    const applicant = { name: null }
    expect(await policy.decideAdmission(applying('m8', { applicant: { ...applicant, email: null, email_verified: false } }))).toEqual({
      allowed: false,
      status: 'active',
      reasons: { email: policy.EMAIL_REASONS.unverified },
    })
    expect(await policy.decideAdmission(applying('m9', { applicant: { ...applicant, email_verified: false } }))).toEqual({
      allowed: false,
      status: 'active',
      reasons: { email: policy.EMAIL_REASONS.unshared },
    })
  })

  it('says it in the words its Rego does, which the page knows in other languages', async () => {
    const { EMAIL_REASONS } = await load()
    const rego = readFileSync(path.join(ROOT, 'policies/members.rego'), 'utf8')
    for (const reason of Object.values(EMAIL_REASONS)) expect(rego).toContain(`"${reason}"`)
  })

  // members' Rego, built into a signed bundle with an organization's layer on
  // top, and run the way a deployment runs it. Needs the opa CLI to build.
  const opa = process.env.OPA ?? 'opa'
  const hasOpa = spawnSync(opa, ['version']).status === 0

  describe.skipIf(!hasOpa)("from the organization's bundle", () => {
    const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
    const organizationKey = publicKey.export({ type: 'spki', format: 'pem' }).toString()

    /** members' rules, with an organization's on top: examples/admission, or just a .manifest. */
    const build = ({ bylaws = false, change }: { bylaws?: boolean; change?: (root: string) => void } = {}) => {
      const root = mkdtempSync(path.join(tmpdir(), 'policy-'))
      cpSync(path.join(ROOT, 'policies'), path.join(root, 'apps/members/policies'), { recursive: true })
      if (bylaws) cpSync(path.join(ROOT, 'examples/admission'), path.join(root, 'policies'), { recursive: true })
      else {
        mkdirSync(path.join(root, 'policies'))
        writeFileSync(path.join(root, 'policies/.manifest'), '{"metadata":{"organization":"Test Club"}}')
      }
      change?.(root)
      writeFileSync(path.join(root, 'key.pem'), privateKey.export({ type: 'pkcs8', format: 'pem' }))
      execFileSync(
        path.join(ROOT, 'node_modules', '.bin', 'fg-policy'),
        ['build', '--base', 'apps/*/policies', '--signing-key', 'key.pem', '--minify'],
        { cwd: root, env: { ...process.env, OPA: opa }, stdio: 'ignore' }
      )
      // The two a deployment has: one to decide, and the whole one to keep.
      return {
        FG_POLICY_BUNDLE: path.join(root, 'policies.min.tar.br'),
        FG_POLICY_WHOLE_BUNDLE: path.join(root, 'policies.tar.gz'),
        FG_POLICY_PUBLIC_KEY: organizationKey,
      }
    }

    it('releases everything and lets anyone join, as members ships it', async () => {
      const policy = await load(build())
      expect(await policy.decideRelease(input('m4'))).toEqual({ claims: membership, reasons: {} })
      expect(await policy.decideAdmission(applying('m4'))).toEqual({ allowed: true, status: 'active', reasons: {} })
      expect(await policy.requestedScopes(TENANT)).toEqual(['openid', 'email', 'profile'])
    })

    it("follows an organization's bylaws on who may join", async () => {
      const policy = await load(build({ bylaws: true }))
      // The address is asked for, because who may join depends on it.
      expect(await policy.requestedScopes(TENANT)).toEqual(['openid', 'email', 'profile', 'residential_address'])

      const referral = { referral: { by: { name: 'old', status: 'active', roles: [], since: '2025-01-01T00:00:00Z' } } }
      expect(await policy.decideAdmission(applying('m6', referral))).toEqual({
        allowed: true,
        status: 'probationary',
        reasons: {},
      })
      const nobody = await policy.decideAdmission(
        applying('m7', { applicant: { email: null, email_verified: false, name: null } })
      )
      expect(nobody.allowed).toBe(false)
      expect(Object.keys(nobody.reasons).sort()).toEqual(['area', 'email', 'referral'])
      expect(nobody.reasons.area).toBe('Share where you live with Members, so we can check it is in Minneapolis.')
    })

    it('shows them to anyone, and gives them to whoever has an opa of their own', async () => {
      const policy = await load(build({ bylaws: true }))
      const { engine, disclosure, pages } = await policy.policyForAnyone(await siteOf())
      expect(engine).toBe('bundle')
      expect(disclosure!.withheld).toBeUndefined()
      expect(disclosure!.packages.map(({ name, about }) => [name, about])).toEqual([
        ['fairgarden.members', undefined],
        ['handbook.club.policies.joining', true],
        ['handbook.club.policies.members-rights', true],
      ])
      expect(disclosure!.packages[0]).toMatchObject({ title: 'Your membership' })
      // What the organization says of membership, as its documents do, and in their order.
      expect(pages).toEqual([
        { title: 'Section 2.1: Who may join', words: expect.stringMatching(/^Somebody may become a member only if [\s\S]*\*\*probation\*\*\.$/), packages: ['handbook.club.policies.joining'] },
        { title: 'Section 2.2: Members’ rights', words: expect.stringContaining('- be heard before'), packages: ['handbook.club.policies.members-rights'] },
      ])
      expect(disclosure!.layers.map(({ role }) => role)).toEqual(['base', 'organization'])
      const { revision, file } = (await policy.bundleShared(await siteOf()))!
      expect(revision).toBe(disclosure!.revision)
      expect(gunzipSync(file).toString('latin1')).toContain('A member needs to refer you.')
    })

    it('says of membership what was adopted since it was deployed, and decides by what it was deployed with', async () => {
      const policy = await load(build({ bylaws: true }))
      const since = build({
        bylaws: true,
        change: (root) => {
          const page = path.join(root, 'policies/bylaws/membership/who-may-join/page.md')
          writeFileSync(page, readFileSync(page, 'utf8').replace('Minneapolis', 'Minneapolis, or work there'))
          const rules = path.join(root, 'policies/fairgarden/members/admission.rego')
          writeFileSync(rules, readFileSync(rules, 'utf8').replace('Ask one for a referral link.', 'Any of them.'))
        },
      })
      const { policies } = await import('@fairgarden/members/lib/policy-deliveries')
      vi.spyOn(policies, 'sourceFor').mockResolvedValue({ engine: 'bundle', source: readFileSync(since.FG_POLICY_BUNDLE), whole: () => readFileSync(since.FG_POLICY_WHOLE_BUNDLE), publicKey: since.FG_POLICY_PUBLIC_KEY })
      const { pages, disclosure } = await policy.policyForAnyone(await siteOf())
      expect(pages[0].words).toContain('they live in Minneapolis, or work there')
      expect(JSON.stringify(disclosure!.packages[0])).toContain('Ask one for a referral link.')
      // Nobody goes without the page where that cannot be read.
      vi.spyOn(policies, 'sourceFor').mockRejectedValue(new Error('no database'))
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect((await policy.policyForAnyone(await siteOf())).pages[0].words).toContain('they live in Minneapolis.')
    })

    it('gives nobody what was closed to them since it was deployed, on its page or in its file', async () => {
      const policy = await load(build({ bylaws: true }))
      const [before, site] = [(await policy.bundleShared(await siteOf()))!, await siteOf()]
      expect(gunzipSync(before.file).toString('latin1')).toContain('come to every meeting')
      const since = build({
        bylaws: true,
        change: (root) => {
          const rules = path.join(root, 'policies/bylaws/membership/members-rights/members-rights.rego')
          writeFileSync(rules, readFileSync(rules, 'utf8').replace('package handbook', '# custom:\n#   withheld: true\npackage handbook'))
        },
      })
      const { policies } = await import('@fairgarden/members/lib/policy-deliveries')
      vi.spyOn(policies, 'sourceFor').mockResolvedValue({ engine: 'bundle', source: readFileSync(since.FG_POLICY_BUNDLE), whole: () => readFileSync(since.FG_POLICY_WHOLE_BUNDLE), publicKey: since.FG_POLICY_PUBLIC_KEY })
      expect((await policy.policyForAnyone(site)).pages.map(({ title }) => title)).toEqual(['Section 2.1: Who may join'])
      const { revision, file } = (await policy.bundleShared(site))!
      expect(revision).toBe(before.revision)
      expect(gunzipSync(file).toString('latin1')).toContain('A member needs to refer you.')
      expect(gunzipSync(file).toString('latin1')).not.toContain('come to every meeting')
    })

    it('has nothing to give where its built-in rules decide, and says no more than that where it cannot be read', async () => {
      const builtIn = await load()
      expect(await builtIn.policyForAnyone(await siteOf())).toEqual({ engine: 'builtin', pages: [] })
      expect(await builtIn.bundleShared(await siteOf())).toBeUndefined()
      const refused = await load({ ...build(), FG_POLICY_PUBLIC_KEY: generateKeyPairSync('ec', { namedCurve: 'P-256' }).publicKey.export({ type: 'spki', format: 'pem' }).toString() })
      vi.spyOn(console, 'error').mockImplementation(() => undefined)
      expect(await refused.policyForAnyone(await siteOf())).toEqual({ engine: 'bundle', pages: [], unavailable: true })
    })
  })
})
