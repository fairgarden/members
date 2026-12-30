import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { exportJWK, generateKeyPair, type JWK } from 'jose'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { createPolicy } from '@fairgarden/policy'
import { rebuild } from '@fairgarden/policy/build'
import { announcePolicy, answerBundleRequest, BUNDLES_PATH, readBundleRequest } from '@fairgarden/policy/delivery'
import { ROOT, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'
import { keepsPositions } from './helpers/positions'

/** What this service asks, once procedure has delivered the documents: the same as when it was deployed with them, for a delivered policy has only what was asked for. */

const TENANT = 'elm.example'
const PROCEDURE = `https://${TENANT}/procedure`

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
	"terms": {"positions": [{"id": "keeper-of-the-water", "title": "Water Committee", "elected": true}]},
	"missing": [],
}
`

const load = async () => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure', FG_MEMBERS_SECRET: 'a-test-secret', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '' })) vi.stubEnv(name, value)
  const [policy, deliveries, standards, listed, committees, positions, organizations, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/policy'),
    import('@fairgarden/members/lib/policy-deliveries'),
    import('@fairgarden/members/lib/standards'),
    import('@fairgarden/members/lib/committee-list'),
    import('@fairgarden/members/lib/committees'),
    import('@fairgarden/members/lib/positions'),
    import('@fairgarden/members/lib/organization'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...policy, ...deliveries, ...standards, ...listed, ...committees, ...positions, ...organizations, here: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}
type App = Awaited<ReturnType<typeof load>>

/** What the live release asked for before there was anything on committees and positions. */
const BEFORE = ['org/fairgarden/membership', 'org/fairgarden/procedure/policies/administering']

describe.skipIf(!hasOpa)('a policy that procedure delivered', () => {
  const database = useDatabase()
  let deployed: string
  let key: { sign: JWK & { kid: string }; published: JWK }
  let id: ReturnType<typeof keepsPositions>
  let invited: number
  /** What each bundle that procedure was asked for was to have in it. */
  let asked: string[][]
  let errors: ReturnType<typeof vi.spyOn>

  beforeAll(async () => {
    const env = organization((documents) => {
      cpSync(path.join(ROOT, 'e2e/documents/committees'), path.join(documents, 'committees'), { recursive: true })
      writeFileSync(path.join(documents, 'positions.rego'), POSITIONS)
    })
    // As a site is deployed: beside the service, with nothing of it in the environment.
    deployed = mkdtempSync(path.join(tmpdir(), 'deployed-'))
    mkdirSync(path.join(deployed, '.policy'))
    cpSync(env.FG_POLICY_BUNDLE, path.join(deployed, '.policy/policies.min.tar.br'))
    cpSync(env.FG_POLICY_WHOLE_BUNDLE, path.join(deployed, '.policy/policies.tar.gz'))
    const pair = await generateKeyPair('ES256', { extractable: true })
    const named = { kid: 'procedure', alg: 'ES256' }
    key = { sign: { ...(await exportJWK(pair.privateKey)), ...named }, published: { ...(await exportJWK(pair.publicKey)), ...named } }
  })

  /** Which version of the documents is in force there. */
  let inForce: { version: number; adoptedAt: Date }
  /** One that says the same as an earlier one, by the number of that. */
  const same = new Map<number, number>()
  /** Those that no longer have the tool committee. */
  const withoutTools = new Set<number>()

  /** The documents as they are in one version: something in them says which. */
  const build = (from: Uint8Array, version: number) => {
    const as = same.get(version) ?? version
    const saidOf = (file: string, text: string) =>
      file.endsWith('positions.rego') ? text.replace('"The positions there are.",', `"The positions there are, as of version ${as}.",`) : withoutTools.has(as) ? text.replace(/^.*"committee:tools".*\n/m, '') : text
    const change = (sources: ReadonlyMap<string, string>) =>
      new Map([...sources].flatMap(([file, text]) => (withoutTools.has(as) && file.endsWith('tools.committee.rego') ? [] : [[file, saidOf(file, text)]])))
    return rebuild({ from, change })
  }

  /** Procedure, answering a service with what it asks for of the documents in force. */
  const answers = async (request: Request): Promise<Response> => {
    const wanted = (await readBundleRequest(request, { issuer: PROCEDURE, keys: [key.published] }))!
    asked.push(wanted.only)
    const built = await build(wanted.from, inForce.version)
    const [minified, whole] = [await built.minified(wanted.only), await built.whole()]
    built.close()
    return answerBundleRequest({ base: built.from, ...inForce, revision: built.revision, minified, whole })
  }

  beforeEach(async () => {
    vi.spyOn(process, 'cwd').mockReturnValue(deployed)
    same.clear()
    withoutTools.clear()
    errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    ;[id, invited, asked] = [keepsPositions(), 0, []]
    vi.stubGlobal('fetch', async (url: string | URL, init?: RequestInit) => {
      const said = await id.answer(url, init)
      if (said) return said
      if (String(url) === `${PROCEDURE}/auth/jwks`) return Response.json({ keys: [key.published] })
      if (String(url) === `${PROCEDURE}${BUNDLES_PATH}`) return answers(new Request(url, init))
      if (String(url).endsWith('/invitations')) {
        invited += 1
        return Response.json({}, { status: 201 })
      }
      return new Response('', { status: 503 })
    })
    for (const table of ['delivered_policies', 'position_sites', 'committees', 'changes', 'signals', 'members', 'roll', 'organizations']) await database.pool.query(`delete from members_${table}`)
  })
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.unstubAllGlobals()
    vi.restoreAllMocks()
  })

  /** Procedure puts a version into force, and tells this service. */
  const deliver = (app: App, version = 1) => {
    inForce = { version, adoptedAt: new Date(Date.UTC(2026, 11, version)) }
    return announcePolicy({
      issuer: PROCEDURE,
      key: key.sign,
      to: app.here.url,
      ...inForce,
      fetch: async (url, init) => app.takeDelivery(new Request(url as string, { ...init, headers: { ...(init?.headers as Record<string, string>), host: TENANT } }), `host~${TENANT}`),
    })
  }
  /** One that a release from before kept, as it asked for it then: with less in it, by the revision it was deployed with and nothing besides. */
  const keptBefore = async () => {
    const [{ drizzleDeliveries }, { db }, { deliveredPolicies }] = await Promise.all([import('@fairgarden/policy/drizzle'), import('@fairgarden/members/lib/db'), import('@fairgarden/members/lib/schema')])
    const built = await build(new Uint8Array(readFileSync(path.join(deployed, '.policy/policies.tar.gz'))), 1)
    const kept = { tenant: TENANT, base: built.from, version: 1, adoptedAt: new Date(Date.UTC(2026, 11, 1)), revision: built.revision, minified: await built.minified(BEFORE), whole: await built.whole() }
    await drizzleDeliveries(db, deliveredPolicies).keep(kept)
    built.close()
  }
  const add = (sub: string, ...roles: string[]) => database.pool.query("insert into members_members (tenant, sub, email, name, status, roles) values ($1, $2, $3, $4, 'active', $5)", [TENANT, sub, `${sub}@example.com`, sub, JSON.stringify(roles)])

  /** That somebody finds here all that the documents have, by asking each thing as it is asked. */
  const hasEverything = async (app: App) => {
    const source = (await app.policies.sourceFor(app.receivingAt(app.here)))!
    expect(source).toBeDefined()
    const own = Object.fromEntries(Object.keys(app.STANDARDS).map((name) => [name, () => ({})]))
    const policy = createPolicy<Record<string, { input: unknown; result: object }>>({ name: 'fairgarden/members', standards: app.STANDARDS, source, builtIn: own })
    const unanswered: string[] = []
    for (const name of Object.keys(app.STANDARDS)) await policy.decide(name, { tenant: TENANT, facts: { roles: [] } }).catch(() => unanswered.push(name))
    expect(unanswered).toEqual([])

    expect((await app.committeesFor(app.here, { sub: 'ana', confirms: true, seesList: true }, 'en')).map(({ id: goesBy, joining }) => [goesBy, joining])).toEqual([['tools', 'open'], ['compost', 'head'], ['seed-swap', 'vote']])
    expect(await app.positionsSaid(app.here)).toEqual([{ id: 'keeper-of-the-water', title: 'Water Committee' }])
  }

  it('has every question in it that is asked, and the committees and positions of the documents', async () => {
    const app = await load()
    await add('ana', 'Tool Committee')
    expect(await deliver(app)).toMatchObject({ accepted: true, version: 1 })
    expect(asked).toEqual([[...app.PACKAGES]])
    await hasEverything(app)
    expect(errors).not.toHaveBeenCalled()
  })

  it('has the positions handed over, and nothing handed over that is a committee', async () => {
    const app = await load()
    await deliver(app)
    await add('ana', 'Water Committee', 'Tool Committee')
    await app.keepPositions(app.here, { sub: 'ana', positionsAt: null })
    expect(id.founded).toMatchObject([{ account: 'ana', position: { id: 'keeper-of-the-water', title: 'Water Committee' } }])
    expect(await app.arePositionsKeptThere(TENANT)).toBe(true)
  })

  it('has a committee be over as the version delivered last no longer has it, however often it was back, and says nothing of one by an older version', async () => {
    withoutTools.add(2)
    same.set(3, 1)
    same.set(4, 2)
    const rolesOf = async () => (await database.pool.query("select roles from members_members where sub = 'bo'")).rows[0].roles
    const goBy = async (version: number) => {
      const app = await load()
      expect(await deliver(app, version)).toMatchObject({ accepted: true, version })
      return { app, there: (await app.committeesHere(app.here)).map(({ id: goesBy }) => goesBy) }
    }
    await add('bo', 'Tool Committee')
    expect((await goBy(1)).there).toContain('tools')
    expect((await goBy(2)).there).not.toContain('tools')
    expect(await rolesOf()).toEqual([])
    const { app, there } = await goBy(3)
    expect(there).toContain('tools')
    await app.step(TENANT, { id: 'tools', name: 'Tool Committee' }, 'bo', true, { how: 'self', by: 'bo' })
    expect(await rolesOf()).toEqual(['Tool Committee'])
    const { app: now } = await goBy(4)
    expect(await rolesOf()).toEqual([])

    // A deployment on its way out was given an older version, and another has been given a newer one since.
    await now.step(TENANT, { id: 'compost', name: 'Compost Committee' }, 'bo', true, { how: 'self', by: 'bo' })
    await database.pool.query("insert into members_delivered_policies (tenant, base, version, adopted_at, revision) values ($1, 'another', 5, '2026-12-05', 'newer')", [TENANT])
    const before = (await database.pool.query('select goes_by, said_at, ended_at from members_committees order by goes_by')).rows
    await add('cy', 'Tool Committee')
    await now.committeesHere(now.here)
    expect((await database.pool.query('select goes_by, said_at, ended_at from members_committees order by goes_by')).rows).toEqual(before)
  })

  it('lets a new organization invite its members', async () => {
    const app = await load()
    await deliver(app)
    await app.openOrganization(TENANT, 'ann')
    await database.pool.query(`insert into members_roll (tenant, name, email, roles) values ($1, 'Ann', 'ann@example.com', '["President"]'), ($1, 'Ben', 'ben@example.com', '["Tool Committee"]')`, [TENANT])
    const session = { tenant: TENANT, sub: 'ann', email: 'ann@example.com', emailVerified: true, name: 'Ann', idToken: '' }
    expect(await app.inviteEveryone(app.here, session as never, 'en')).toEqual({ sent: 2, failed: 0, done: true })
    expect(invited).toBe(2)
  })

  it('has all of it too where an older release asked for less, until it is delivered again, which it is', async () => {
    let app = await load()
    await keptBefore()
    await add('ana', 'Tool Committee')
    app = await load()
    await hasEverything(app)
    // The same version, of the same documents, for a deployment with the same policy: and more is asked now.
    expect(await deliver(app)).toMatchObject({ accepted: true, version: 1 })
    expect(asked).toEqual([[...app.PACKAGES]])
    // In a process that has gone by the first for a while, and in a new one.
    await hasEverything(app)
    app = await load()
    await hasEverything(app)
    // Once it is there, it is not fetched again.
    await deliver(app)
    expect(asked).toHaveLength(1)
    expect(errors).not.toHaveBeenCalled()
  })
})
