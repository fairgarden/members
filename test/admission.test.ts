import { randomBytes } from 'node:crypto'
import { rmSync } from 'node:fs'
import path from 'node:path'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

/** Asking to join, and somebody confirming what an applicant has done, until they are a member. */

// Nothing is told once a request has its answer: there is no request.
vi.mock('next/server', () => ({ after: () => undefined }))

const TENANT = 'one.test'

const session = (sub: string, over: { email?: string | null; emailVerified?: boolean } = {}) => ({
  tenant: TENANT,
  sub,
  email: `${sub}@example.com`,
  emailVerified: true,
  name: sub,
  idToken: '',
  ...over,
})

const load = async (env: Record<string, string>) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, { FG_MEMBERS_ID_URL: 'https://{tenant}/id' }, env)
  const [admission, members, people, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/admission'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/people'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...admission, ...members, ...people, site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

describe('joining', () => {
  const database = useDatabase()
  afterEach(() => vi.unstubAllEnvs())

  it('takes an address they have verified, whatever else it takes, and says which is missing', async () => {
    const { standingOf, site } = await load({ FG_POLICY_BUNDLE: 'none' })
    expect(await standingOf(site, session('a1'), 'Join', undefined)).toMatchObject({ allowed: true, canAsk: false })
    expect(await standingOf(site, session('a2', { email: null, emailVerified: false }), 'Join', undefined)).toMatchObject({ allowed: false, canAsk: false, email: 'unverified' })
    expect(await standingOf(site, session('a3', { email: undefined, emailVerified: false }), 'Join', undefined)).toMatchObject({ allowed: false, canAsk: false, email: 'unshared' })
    // Nothing was decided of those it could not have let in.
    const { rows } = await database.pool.query('select subject from members_policy_decisions')
    expect(rows).toEqual([{ subject: 'a1' }])
  })

  describe.skipIf(!hasOpa)('where the documents ask for more', () => {
    let env: Record<string, string>
    beforeAll(() => {
      // With no application of theirs: `applications.test.ts` is where there is one.
      env = organization((documents) => rmSync(path.join(documents, 'executive/membership/membership-application'), { recursive: true }))
    })

    it('starts with asking, goes on as each thing is confirmed, and is done when they all are', async () => {
      const { standingOf, applicantOf, applyToJoin, confirmFacts, admitMember, createReferral, findApplication, findMember, findReferral, applicationsOf, countApplications, factsIn, site } = await load(env)
      await admitMember(TENANT, { sub: 'old', email: 'old@example.com', name: 'Old', status: 'active' })
      const link = await createReferral(TENANT, 'old')

      const before = await standingOf(site, session('b1'), 'Preview', link.id)
      expect(before).toMatchObject({ allowed: false, canAsk: true, referrer: { sub: 'old' } })
      expect(before.admission!.requirements.filter(({ met }) => met).map(({ id }) => id)).toEqual(['vouched'])

      await applyToJoin(TENANT, { sub: 'b1', email: 'b1@example.com', name: 'B', referral: link.id })
      // The link is theirs from then on, and goes on counting for them without it.
      expect(await findReferral(TENANT, link.id)).toBeUndefined()
      expect(await standingOf(site, session('b1'), 'Preview', undefined)).toMatchObject({ canAsk: true, referrer: { sub: 'old' }, application: { sub: 'b1' } })
      expect((await applicationsOf(TENANT)).map(({ sub }) => sub)).toEqual(['b1'])
      expect(await countApplications('two.test')).toBe(0)

      const first = await applicantOf(site, (await findApplication(TENANT, 'b1'))!, 'Preview')
      expect(first.known).toEqual(['vouched-by-member'])
      const form = new FormData()
      form.set('fact.is-who-it-is-for', 'yes')
      form.set('fact.applicant-hours', '1')
      form.set('fact.something-else', 'yes')
      const said = factsIn(form, first.admission!.facts)
      expect(said).toEqual({ 'is-who-it-is-for': true, 'applicant-hours': 1 })
      const half = (await confirmFacts(TENANT, 'b1', 'old', said))!
      expect(half.confirmed).toEqual({
        'is-who-it-is-for': { value: true, by: 'old', at: expect.any(String) },
        'applicant-hours': { value: 1, by: 'old', at: expect.any(String) },
      })
      expect((await applicantOf(site, half, 'Confirm')).admission).toMatchObject({ allowed: false })

      // Somebody else puts one right: the other stays whoever's it was.
      const whole = (await confirmFacts(TENANT, 'b1', 'another', { 'is-who-it-is-for': true, 'applicant-hours': 2.5 }))!
      expect(whole.confirmed).toMatchObject({ 'is-who-it-is-for': { by: 'old' }, 'applicant-hours': { by: 'another' } })
      expect((await applicantOf(site, whole, 'Confirm')).admission).toMatchObject({ allowed: true })

      await admitMember(TENANT, { ...whole, status: 'probationary' })
      expect(await findMember(TENANT, 'b1')).toMatchObject({ status: 'probationary', referredBy: 'old', email: 'b1@example.com' })
      expect(await findApplication(TENANT, 'b1')).toBeUndefined()
    })

    it('takes back what was said of somebody, and what they asked', async () => {
      const { applyToJoin, confirmFacts, withdrawApplication, findApplication, rememberSignIn, factsIn, unreadIn } = await load(env)
      await applyToJoin(TENANT, { sub: 'c1', email: 'c1@example.com', name: null })
      await confirmFacts(TENANT, 'c1', 'old', { 'is-who-it-is-for': false, 'applicant-hours': 4 })
      const form = new FormData()
      form.set('fact.is-who-it-is-for', '')
      form.set('fact.applicant-hours', 'a few')
      // Not known after all; and what is no number changes nothing.
      const asked = [{ id: 'is-who-it-is-for', type: 'yes-no', label: '' }, { id: 'applicant-hours', type: 'number', label: '' }] as const
      const said = factsIn(form, asked)
      expect(said).toEqual({ 'is-who-it-is-for': null })
      expect(unreadIn(form, asked)).toEqual(['applicant-hours'])
      // A number is one as anybody here writes it; one that could be a thousand, or less than nothing, is asked for again.
      const hours = (written: string) => {
        form.set('fact.applicant-hours', written)
        return unreadIn(form, asked).length > 0 ? 'unread' : factsIn(form, asked)['applicant-hours']
      }
      expect(['2', ' 2.5 ', '1,5', '.5', '٢', '১,৫', '12000', '1.125', '', '  '].map(hours)).toEqual([2, 2.5, 1.5, 0.5, 2, 1.5, 12000, 1.125, null, null])
      expect(['two', '1,000', '-1', '1e3', '0x10', 'Infinity', '1.2.3', '2 h'].map(hours)).toEqual(Array(8).fill('unread'))
      expect(Object.keys((await confirmFacts(TENANT, 'c1', 'old', said))!.confirmed)).toEqual(['applicant-hours'])

      // Who they are is as of their last sign-in, and asking again loses nothing.
      await rememberSignIn(TENANT, { sub: 'c1', toldAt: Date.now() }, { email: 'new@example.com', name: 'C' })
      expect(await applyToJoin(TENANT, { sub: 'c1', email: 'new@example.com', name: 'C' })).toMatchObject({ email: 'new@example.com', name: 'C', confirmed: { 'applicant-hours': { value: 4 } } })
      await withdrawApplication(TENANT, 'c1')
      expect(await findApplication(TENANT, 'c1')).toBeUndefined()
      expect(await confirmFacts(TENANT, 'c1', 'old', { 'applicant-hours': 9 })).toBeUndefined()
    })

    it('counts a referral only from an active member', async () => {
      const { admitMember, createReferral, standingOf, site } = await load(env)
      await admitMember(TENANT, { sub: 'new', email: 'new-one@example.com', name: 'New', status: 'probationary' })
      const link = await createReferral(TENANT, 'new')
      const { admission, referrer } = await standingOf(site, session('d1'), 'Preview', link.id)
      expect(referrer?.sub).toBe('new')
      expect(admission!.requirements.every(({ met }) => !met)).toBe(true)
    })
  })
})
