import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest'
import { useDatabase } from './helpers/database'

/** Taking the organization's policy from procedure: only from there, only for this site, and kept in the database. */

// eslint-disable-next-line react-hooks/rules-of-hooks -- no hook of React’s
useDatabase()

let on: typeof import('@fairgarden/members/lib/policy-deliveries')
let sites: typeof import('@fairgarden/members/lib/site')

beforeAll(async () => {
  vi.stubEnv('FG_MEMBERS_ID_URL', 'https://{tenant}/id')
  vi.stubEnv('FG_MEMBERS_PROCEDURE_URL', 'https://procedures.{tenant}')
  ;[on, sites] = await Promise.all([import('@fairgarden/members/lib/policy-deliveries'), import('@fairgarden/members/lib/site')])
})
afterAll(() => {
  vi.unstubAllEnvs()
})

const siteAt = (tenant: string) => sites.resolveSite(`host~${tenant}`, new Headers({ host: tenant }))!

describe('where the policy comes from', () => {
  it('is procedure, as each site is told it is', () => {
    expect(on.receivingAt(siteAt('one.test'))).toEqual({ tenant: 'one.test', audience: 'https://one.test', issuer: 'https://procedures.one.test' })
  })

  it('is the one mounted beside it, or nowhere', () => {
    vi.stubEnv('FG_MEMBERS_PROCEDURE_URL', '')
    vi.stubEnv('MONOLITH_APPS', JSON.stringify({ '@fairgarden/procedure': { mount: '/procedures', tenant: true } }))
    expect(on.receivingAt(siteAt('one.test')).issuer).toBe('https://one.test/procedures')
    vi.stubEnv('MONOLITH_APPS', '{}')
    expect(on.receivingAt(siteAt('one.test')).issuer).toBeUndefined()
    vi.stubEnv('FG_MEMBERS_PROCEDURE_URL', 'https://procedures.{tenant}')
  })

  it('takes nothing from anybody else', async () => {
    const asking = (headers: Record<string, string> = {}) =>
      new Request('https://one.test/api/v1alpha1/policydeliveries', { method: 'POST', body: '{}', headers: { host: 'one.test', ...headers } })
    expect((await on.takeDelivery(asking(), 'host~one.test')).status).toBe(401)
    expect((await on.takeDelivery(asking({ authorization: 'Bearer nothing' }), 'host~one.test')).status).toBe(401)
    expect((await on.takeDelivery(asking(), 'nowhere')).status).toBe(404)
  })
})

describe('what came', () => {
  const at = (day: number) => new Date(Date.UTC(2026, 11, day))
  const minified = new Uint8Array([0, 1, 254, 255])
  const whole = new Uint8Array(50_000).fill(7)

  it('is kept by site and by deployment, to the byte, and never gives way to anything older', async () => {
    const [{ drizzleDeliveries }, { db }, { deliveredPolicies }] = await Promise.all([
      import('@fairgarden/policy/drizzle'),
      import('@fairgarden/members/lib/db'),
      import('@fairgarden/members/lib/schema'),
    ])
    const store = drizzleDeliveries(db, deliveredPolicies)
    const second = { tenant: 'one.test', base: 'a', version: 2, adoptedAt: at(2), revision: 'a2', minified, whole }
    await store.keep(second)
    const found = await store.find('one.test', 'a')
    expect(found).toMatchObject({ version: 2, revision: 'a2', adoptedAt: at(2) })
    expect(new Uint8Array(found!.minified!)).toEqual(minified)
    expect(new Uint8Array(found!.whole!)).toEqual(whole)

    await store.keep({ ...second, version: 1, adoptedAt: at(1), revision: 'a1' })
    expect(await store.peek('one.test', 'a')).toMatchObject({ version: 2 })
    // Back to what it was deployed with.
    await store.keep({ ...second, version: 3, adoptedAt: at(3), revision: 'a', minified: null, whole: null })
    expect(await store.find('one.test', 'a')).toMatchObject({ version: 3, minified: null, whole: null })

    await store.keep({ ...second, base: 'b' })
    expect(await store.peek('one.test', 'b')).toMatchObject({ version: 2 })
    expect(await store.peek('one.test', 'a')).toMatchObject({ version: 3 })
    expect(await store.peek('two.test', 'a')).toBeUndefined()
    // Which was the last to be adopted, for a deployment that has had none of its own yet.
    expect(await store.last('one.test')).toMatchObject({ base: 'a', version: 3 })
    expect(await store.last('two.test')).toBeUndefined()
    // Which is when the first page says that there are new rules.
    expect(await on.adoptedLast('one.test')).toEqual(at(3))
    expect(await on.adoptedLast('two.test')).toBeUndefined()
  })
})
