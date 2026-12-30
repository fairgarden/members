import { inspect } from 'node:util'
import { createLocalJWKSet, decodeJwt, jwtVerify } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EVENT_TYPE, EVENTS_PATH, SESSION_REVOKED } from '@fairgarden/policy/signals'
import type { Site } from '@fairgarden/members/lib/site'
import { useDatabase } from './helpers/database'

/** That what somebody is to the organization has changed reaches procedure, and any other service that goes by it, whatever becomes of either meanwhile. */

const TENANT = 'elm.example'
const PROCEDURE = `https://${TENANT}/procedure`

describe('telling procedure that somebody is to sign in again', () => {
  const database = useDatabase()
  let told: string[]
  /** What procedure answers with: nothing at all is that nobody is there. */
  let answers: (sub: string, service: string) => number | undefined | Promise<number | undefined>
  let site: Site
  let app: typeof import('@fairgarden/members/lib/signals')
  let db: typeof import('@fairgarden/members/lib/db').db

  const load = async (env: Record<string, string> = {}) => {
    vi.resetModules()
    // What a process remembers goes with it.
    delete (globalThis as Record<symbol, unknown>)[Symbol.for('@fairgarden/members/signals')]
    for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure', FG_MEMBERS_SECRET: 'a-test-secret', FG_POLICY_BUNDLE: 'none', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '', FG_MIGRATE: '', ...env })) vi.stubEnv(name, value)
    app = await import('@fairgarden/members/lib/signals')
    ;({ db } = await import('@fairgarden/members/lib/db'))
    const { resolveSite } = await import('@fairgarden/members/lib/site')
    site = resolveSite(`host~${TENANT}`, new Headers({ host: TENANT, 'x-forwarded-proto': 'https' }))!
  }
  beforeEach(async () => {
    told = []
    answers = () => 202
    vi.stubGlobal('fetch', async (url: string, { body }: { body: string }) => {
      const { sub_id: about, aud } = decodeJwt(body) as { sub_id: { sub: string }; aud: string }
      expect(url).toBe(`${aud}${EVENTS_PATH}`)
      const status = await answers(about.sub, aud)
      if (status === undefined) throw new TypeError('fetch failed')
      if (status === 202) told.push(body)
      return new Response(null, { status })
    })
    for (const table of ['members_signals', 'members_members', 'members_applications', 'members_organizations', 'members_roll']) await database.pool.query(`delete from ${table}`)
    await load()
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const left = async () => (await database.pool.query('select sub, attempts, extract(epoch from next_at - now())::float8 as wait from members_signals order by sub')).rows as { sub: string; attempts: number; wait: number }[]
  const changes = async (...subs: string[]) => (await db()).transaction(async (tx) => { for (const sub of subs) await app.signsInAgain(tx, TENANT, sub) })
  const subsOf = () => told.map((token) => (decodeJwt(token) as { sub_id: { sub: string } }).sub_id.sub).sort()
  /** As if that long had gone by since. */
  const passes = (seconds: number) => database.pool.query("update members_signals set next_at = next_at - $1 * interval '1 second', expires_at = expires_at - $1 * interval '1 second'", [seconds])

  it('says who, signed with this site’s own key, and nothing of what they are', async () => {
    await changes('kim')
    await app.tellServices(site)
    expect(told).toHaveLength(1)
    const { publishedKeys } = await import('@fairgarden/members/lib/client-keys')
    const { payload } = await jwtVerify(told[0], createLocalJWKSet({ keys: await publishedKeys(TENANT) } as never), { issuer: site.url, audience: PROCEDURE, typ: EVENT_TYPE })
    expect(payload).toMatchObject({ sub_id: { format: 'iss_sub', iss: `https://${TENANT}/id`, sub: 'kim' }, events: { [SESSION_REVOKED]: {} } })
    expect(await left()).toEqual([])
    // Nothing of it is there once it is taken, nor is it said again.
    await app.tellServices(site)
    expect(told).toHaveLength(1)
  })

  it('is written with the change, and with nothing that did not come about', async () => {
    await expect(
      (await db()).transaction(async (tx) => {
        await app.signsInAgain(tx, TENANT, 'kim')
        throw new Error('It came to nothing')
      })
    ).rejects.toThrow('It came to nothing')
    expect(await left()).toEqual([])
    // Nor does the change come about where it can't be written.
    const { endAdvisor, findAdvisor, makeAdvisor } = await import('@fairgarden/members/lib/advisors')
    await makeAdvisor(await db(), TENANT, { sub: 'kim', email: 'kim@example.com', name: 'Kim' }, null)
    const { id } = (await findAdvisor(TENANT, 'kim'))!
    await database.pool.query('alter table members_signals rename to away')
    await expect(endAdvisor(TENANT, id)).rejects.toThrow()
    await database.pool.query('alter table away rename to members_signals')
    expect(await findAdvisor(TENANT, 'kim')).toBeDefined()
    await endAdvisor(TENANT, id)
    expect([await findAdvisor(TENANT, 'kim'), (await left()).map(({ sub }) => sub)]).toEqual([undefined, ['kim']])
  })

  it('is tried again where procedure is away, less and less often, and given up after three days', async () => {
    answers = () => undefined
    const said = vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    await changes('kim')
    await app.tellServices(site)
    // Right away, once: it may have been only a moment. And then not for a while.
    let [row] = await left()
    expect(row).toMatchObject({ sub: 'kim', attempts: 2 })
    expect(row.wait).toBeGreaterThan(20)
    await app.tellServices(site)
    expect((await left())[0].attempts).toBe(2)
    const waits: number[] = []
    for (let day = 0; day < 9; day += 1) {
      await passes(waits.at(-1) ?? 31)
      await app.tellServices(site)
      ;[row] = await left()
      waits.push(Math.round(row.wait) + 1)
    }
    expect(waits.map((one) => Math.round(one / 30))).toEqual([2, 4, 8, 16, 32, 64, 120, 120, 120])
    expect(inspect(said.mock.calls)).not.toMatch(/kim/)

    await passes(3 * 24 * 60 * 60)
    answers = () => 202
    await app.tellServices(site)
    expect([await left(), told]).toEqual([[], []])
  })

  it('says it of the others where it is not taken of one', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    answers = (sub) => (sub === 'kim' ? 500 : 202)
    await changes('ana', 'kim', 'lou')
    await app.tellServices(site)
    expect(subsOf()).toEqual(['ana', 'lou'])
    expect((await left()).map(({ sub }) => sub)).toEqual(['kim'])
  })

  it('says it to every service that goes by it, and again to no more than those that did not take it', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
    const MEETINGS = `https://${TENANT}/meetings`
    await load({ FG_MEMBERS_SERVICE_MEETINGS_URL: 'https://{tenant}/meetings', FG_MEMBERS_SERVICE_EVENTS_URL: 'https://{tenant}/events' })
    const toldTo = () => told.splice(0).map((token) => (decodeJwt(token) as { aud: string }).aud).sort()
    await changes('kim')
    await app.tellServices(site)
    expect([toldTo(), await left()]).toEqual([[MEETINGS, PROCEDURE], []])
    answers = (_sub, service) => (service === MEETINGS ? 503 : 202)
    await changes('kim')
    await app.tellServices(site)
    expect(toldTo()).toEqual([PROCEDURE])
    await passes(60)
    answers = () => 202
    await app.tellServices(site)
    expect([toldTo(), await left()]).toEqual([[MEETINGS], []])
    // Something else changed, which both have yet to hear of, whoever took the last.
    answers = (_sub, service) => (service === MEETINGS ? 503 : 202)
    await changes('kim')
    await app.tellServices(site)
    await changes('kim')
    answers = () => 202
    toldTo()
    await app.tellServices(site)
    expect(toldTo()).toEqual([MEETINGS, PROCEDURE])
  })

  it('says all there is, however many', async () => {
    await changes(...Array.from({ length: 27 }, (_, at) => `m${at}`))
    await app.tellServices(site)
    expect(new Set(subsOf()).size).toBe(27)
    expect(await left()).toEqual([])
  })

  it('says it once more where something changed again as it was being sent', async () => {
    answers = async () => {
      answers = () => 202
      await changes('kim')
      return 202
    }
    await changes('kim')
    await app.tellServices(site)
    expect(subsOf()).toEqual(['kim', 'kim'])
    expect(new Set(told.map((token) => decodeJwt(token).jti)).size).toBe(2)
    expect(await left()).toEqual([])
  })

  it('is done by whoever comes by, and not looked for by each of them', async () => {
    await changes('kim')
    // By another process than the one that wrote it.
    await load()
    const reads = vi.spyOn(await db(), 'delete')
    await app.tellAfter(site)
    expect(subsOf()).toEqual(['kim'])
    const once = reads.mock.calls.length
    await app.tellAfter(site)
    await app.tellAfter(site)
    expect(reads.mock.calls.length).toBe(once)
    // Who just changed something looks all the same.
    await changes('lou')
    await app.tellAfter(site)
    expect(subsOf()).toEqual(['kim', 'lou'])
  })

  it('never throws at whoever comes by', async () => {
    const said = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await changes('kim')
    await database.pool.query('alter table members_signals rename to away')
    await expect(app.tellAfter(site)).resolves.toBeUndefined()
    await database.pool.query('alter table away rename to members_signals')
    expect(said).toHaveBeenCalledOnce()
    expect(inspect(said.mock.calls, { depth: 9 })).not.toMatch(/kim|elm\.example/)
  })

  it('keeps nothing where there is no procedure, and says nothing from a preview that is not the site', async () => {
    await load({ FG_MEMBERS_PROCEDURE_URL: '' })
    await changes('kim')
    await app.tellServices(site)
    expect([await left(), told]).toEqual([[], []])
    await load({ VERCEL_ENV: 'preview' })
    await changes('kim')
    await app.tellServices(site)
    expect([(await left()).length, told]).toEqual([1, []])
    // One that migrates has a database of its own, and is a site of its own.
    await load({ VERCEL_ENV: 'preview', FG_MIGRATE: 'build' })
    await app.tellServices(site)
    expect(subsOf()).toEqual(['kim'])
  })
})
