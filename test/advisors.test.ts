import { createLocalJWKSet, decodeJwt, jwtVerify } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { EVENT_TYPE, SESSION_REVOKED } from '@fairgarden/policy/signals'
import { useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** Whoever helps an organization from outside it: how they come to, what they are told to be, and how it ends. */

const TENANT = 'one.test'
const PROCEDURE = 'https://one.test/procedure'

const session = (sub: string, over: { email?: string | null; emailVerified?: boolean } = {}) => ({
  tenant: TENANT,
  sub,
  email: `${sub}@example.com`,
  emailVerified: true,
  name: `${sub} at id`,
  idToken: '',
  ...over,
})

const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, { FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure', FG_POLICY_BUNDLE: 'none' }, env)
  const [advisors, organizations, members, keys, list, signals, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/advisors'),
    import('@fairgarden/members/lib/organization'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/client-keys'),
    import('@fairgarden/members/lib/member-list'),
    import('@fairgarden/members/lib/signals'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...advisors, ...organizations, ...members, ...keys, ...list, ...signals, site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

describe('advisors', () => {
  const database = useDatabase()
  /** Who was sent an invitation, and what procedure was told. */
  let invited: string[]
  let told: string[]
  let answers: () => number
  beforeEach(async () => {
    invited = []
    told = []
    answers = () => 202
    vi.stubGlobal('fetch', async (url: string, { body }: { body: string }) => {
      if (url === `${PROCEDURE}/api/v1alpha1/securityevents`) {
        told.push(body)
        return new Response(null, { status: answers() })
      }
      const { email } = JSON.parse(body).spec
      if (email.startsWith('bounces')) return new Response('no', { status: 502 })
      invited.push(email)
      return Response.json({}, { status: 201 })
    })
    for (const table of ['members_organizations', 'members_roll', 'members_members', 'members_advisors']) await database.pool.query(`delete from ${table}`)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('are who set an organization up for a group they are not in, once its members are invited', async () => {
    const { openOrganization, organizationOf, sayKind, putDown, rollOf, inviteEveryone, findAdvisor, findMember, peopleIn, advisingNow, site } = await load()
    await openOrganization(TENANT, 'ada')
    await sayKind(TENANT, session('ada'), { kind: 'new', advises: false })
    expect(await rollOf(TENANT)).toHaveLength(1)
    // They are not one of them after all, and then on nobody's list.
    await sayKind(TENANT, session('ada'), { kind: 'new', advises: true })
    expect([await rollOf(TENANT), (await organizationOf(TENANT))!.advises]).toEqual([[], true])
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com, Secretary'))
    expect(await findAdvisor(TENANT, 'ada')).toBeUndefined()

    expect(await inviteEveryone(site, session('ada'), 'en', 'Maple Land Trust')).toEqual({ sent: 1, failed: 0, done: true })
    expect(invited).toEqual(['ben@example.com'])
    expect(await findMember(TENANT, 'ada')).toBeUndefined()
    expect(await findAdvisor(TENANT, 'ada')).toMatchObject({ name: 'ada at id', email: 'ada@example.com', organization: 'Maple Land Trust', since: expect.any(Date) })
    expect(await advisingNow(TENANT)).toEqual([{ name: 'ada at id', organization: 'Maple Land Trust' }])

    // It starts again: whoever that was is nobody at the id service now.
    await openOrganization(TENANT, 'new')
    expect([await advisingNow(TENANT), (await organizationOf(TENANT))!.advises]).toEqual([[], false])
  })

  it('are asked to by email, and are one once they sign in with it', async () => {
    const { askAdvisor, advisorsOf, advisingNow, findAdvisor, takeUpAdvising, admitMember, endAdvisor, noLongerAdvises, site } = await load()
    vi.spyOn(console, 'error').mockImplementation(() => {})
    await admitMember(TENANT, { sub: 'ben', email: 'Ben@example.com', name: 'Ben', status: 'active' })
    const kim = { name: 'Kim Poe', email: 'kim@example.com', organization: 'Maple Land Trust' }
    expect(await askAdvisor(site, { ...kim, email: 'ben@example.com' }, 'en')).toBe('member')
    expect(await askAdvisor(site, { ...kim, email: 'bounces@example.com' }, 'en')).toBe('not-sent')
    expect(await askAdvisor(site, { ...kim, organization: null }, 'en')).toBe('sent')
    expect(await askAdvisor(site, kim, 'en')).toBe('sent')
    expect(await advisorsOf(TENANT)).toEqual([expect.objectContaining({ ...kim, sub: null, since: null })])
    // Nobody the members need to know of yet.
    expect(await advisingNow(TENANT)).toEqual([])

    await takeUpAdvising(TENANT, session('kim', { emailVerified: false }))
    await takeUpAdvising(TENANT, session('stranger'))
    await takeUpAdvising('two.test', session('kim'))
    expect(await findAdvisor(TENANT, 'kim')).toBeUndefined()
    await takeUpAdvising(TENANT, session('k1', { email: 'Kim@Example.com' }))
    await takeUpAdvising(TENANT, session('k2', { email: 'kim@example.com' }))
    const [found] = await advisorsOf(TENANT)
    expect(found).toMatchObject({ sub: 'k1', since: expect.any(Date) })

    expect(await endAdvisor('two.test', found.id)).toBeUndefined()
    expect(await endAdvisor(TENANT, found.id)).toBe('k1')
    // Signing in again makes them nothing: they would have to be asked again.
    await takeUpAdvising(TENANT, session('k1', { email: 'kim@example.com' }))
    expect([await advisorsOf(TENANT), await noLongerAdvises(TENANT, 'k1')]).toEqual([[], false])
  })

  it('are none any more once they are members', async () => {
    const { askAdvisor, findAdvisor, takeUpAdvising, admitMember, site } = await load()
    await askAdvisor(site, { name: 'Kim', email: 'kim@example.com', organization: null }, 'en')
    await takeUpAdvising(TENANT, session('kim'))
    await admitMember(TENANT, { sub: 'kim', email: 'kim@example.com', name: 'Kim', status: 'active' })
    expect(await findAdvisor(TENANT, 'kim')).toBeUndefined()
  })

  it.skipIf(!hasOpa)('keep the list only until somebody who lets people in has signed in', async () => {
    const { openOrganization, sayKind, putDown, inviteEveryone, takePlace, rolesHeldIn, peopleIn, site } = await load(organization())
    const { mayConfirm } = await import('@fairgarden/members/lib/policy')
    await openOrganization(TENANT, 'ada')
    await sayKind(TENANT, session('ada'), { kind: 'existing', advises: true })
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com, Officer\nCleo Day, cleo@example.com, Gardener'))
    await inviteEveryone(site, session('ada'), 'en')
    const somebodyMay = async () => (await Promise.all((await rolesHeldIn(TENANT)).map((roles) => mayConfirm(site, { sub: 'x', roles }, 'Preview')))).includes(true)
    await takePlace(TENANT, session('cleo'))
    expect(await somebodyMay()).toBe(false)
    await takePlace(TENANT, session('ben'))
    expect(await somebodyMay()).toBe(true)
  })

  it('have procedure told at once that they are something else now', async () => {
    const { signInAgain, publishedKeys, site } = await load()
    await signInAgain(site, 'kim')
    expect(told).toHaveLength(1)
    const { payload } = await jwtVerify(told[0], createLocalJWKSet({ keys: await publishedKeys(TENANT) } as never), { issuer: site.url, audience: PROCEDURE, typ: EVENT_TYPE })
    expect(payload).toMatchObject({ sub_id: { format: 'iss_sub', iss: 'https://one.test/id', sub: 'kim' }, events: { [SESSION_REVOKED]: {} } })
    expect(decodeJwt(told[0]).exp).toBeUndefined()

    // It not being there changes nothing of what was decided here.
    const said = vi.spyOn(console, 'error').mockImplementation(() => {})
    answers = () => 500
    await signInAgain(site, 'kim')
    expect(said).toHaveBeenCalledOnce()
  })
})
