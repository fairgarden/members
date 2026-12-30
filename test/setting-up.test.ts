import { createLocalJWKSet, jwtVerify } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { onlyOneAtATime, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'
import { keepsPositions } from './helpers/positions'

/** Setting an organization up: who its members are, and inviting them, before anybody can join. */

const TENANT = 'one.test'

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
  Object.assign(process.env, { FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_POLICY_BUNDLE: 'none' }, env)
  const [organizations, arrival, members, keys, policy, list, { resolveSite }] = await Promise.all([
    import('@fairgarden/members/lib/organization'),
    import('@fairgarden/members/lib/arrival'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/client-keys'),
    import('@fairgarden/members/lib/policy'),
    import('@fairgarden/members/lib/member-list'),
    import('@fairgarden/members/lib/site'),
  ])
  return { ...organizations, ...arrival, ...members, ...keys, ...policy, ...list, site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))! }
}

interface Invitation {
  url: string
  token: string
  body: { kind: string; spec: { email: string; url: string; locale?: string } }
}

describe('setting an organization up', () => {
  const database = useDatabase()
  /** What the id service was asked to send. */
  let asked: Invitation[]
  let refuse: (email: string) => boolean
  let id: ReturnType<typeof keepsPositions>
  beforeEach(async () => {
    asked = []
    id = keepsPositions()
    refuse = () => false
    vi.stubGlobal('fetch', async (url: string, init: { headers: Record<string, string>; body: string }) => {
      const answer = await id.answer(url, init)
      if (answer) return answer
      const { headers, body } = init
      const invitation = { url, token: headers.authorization.replace('Bearer ', ''), body: JSON.parse(body) }
      if (refuse(invitation.body.spec.email)) return new Response('no', { status: 503 })
      asked.push(invitation)
      return Response.json({}, { status: 201 })
    })
    for (const table of ['members_organizations', 'members_roll', 'members_members', 'members_applications', 'members_position_sites']) await database.pool.query(`delete from ${table}`)
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('is for whoever opened the site, until its members are invited', async () => {
    const { openOrganization, organizationOf, isBeingSetUp, setsUp, sayKind, rollOf } = await load()
    // A site from before this has nothing to set up.
    expect(isBeingSetUp(await organizationOf(TENANT))).toBe(false)
    await openOrganization(TENANT, 'ann')
    await openOrganization(TENANT, 'ann')
    const opened = await organizationOf(TENANT)
    expect(opened).toMatchObject({ organizer: 'ann', kind: null, setUpAt: null })
    expect([setsUp(opened, 'ann'), setsUp(opened, 'ben'), isBeingSetUp(await organizationOf('two.test'))]).toEqual([true, false, false])

    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await sayKind(TENANT, session('ann'), { kind: 'new', advises: false })
    expect((await organizationOf(TENANT))!.kind).toBe('new')
    expect(await rollOf(TENANT)).toEqual([expect.objectContaining({ name: 'ann at id', email: 'ann@example.com', claimedBy: 'ann' })])
  })

  it('fills in the address of whoever sets it up once they have verified it, unless it is somebody else’s', async () => {
    const { openOrganization, sayKind, putDown, rollOf, nowVerified, peopleIn } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, { sub: 'ann', name: 'Ann', email: null }, { kind: 'existing', advises: false })
    const address = async () => (await rollOf(TENANT)).find(({ claimedBy }) => claimedBy === 'ann')!.email
    await nowVerified(TENANT, { sub: 'ann', email: null, emailVerified: false })
    expect(await address()).toBeNull()
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com'))
    await nowVerified(TENANT, { sub: 'ann', email: 'ben@example.com', emailVerified: true })
    expect(await address()).toBeNull()
    await nowVerified(TENANT, { sub: 'ann', email: 'Ann@example.com', emailVerified: true })
    expect(await address()).toBe('ann@example.com')
    // What was put right since stays.
    await nowVerified(TENANT, { sub: 'ann', email: 'other@example.com', emailVerified: true })
    expect(await address()).toBe('ann@example.com')
  })

  it('keeps one entry for each person, and an address for one of them', async () => {
    const { openOrganization, sayKind, putDown, rollOf, correct, takeOff, missingFrom, peopleIn } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    expect(await putDown(TENANT, peopleIn('Ben Cole, ben@example.com\nBea Cole, ben@example.com, Treasurer\nDora Lin'))).toEqual({ added: 3, shared: ['Bea Cole'] })
    // Again, with more said of them: what was missing is filled in, and what was there stays.
    expect(await putDown(TENANT, peopleIn('ben COLE, ben@example.com, Secretary\nDora  Lin, dora@example.com, 2020-01-02\nBea Cole, bea@example.com, President'))).toEqual({ added: 0, shared: [] })
    const listed = await rollOf(TENANT)
    expect(listed.map(({ name, email, roles }) => [name, email, roles])).toEqual([
      ['ann at id', 'ann@example.com', []],
      ['Bea Cole', 'bea@example.com', ['Treasurer']],
      ['ben COLE', 'ben@example.com', ['Secretary']],
      ['Dora Lin', 'dora@example.com', []],
    ])
    expect(missingFrom(listed, peopleIn('Dorá Lin\nEd Poe'))).toEqual([expect.objectContaining({ name: 'Ed Poe' })])

    const [ann, bea] = listed
    expect(await correct(TENANT, bea.id, { ...bea, email: 'ben@example.com' })).toBe(false)
    expect(await correct(TENANT, bea.id, { name: 'Bea Cole', email: null, roles: [], since: null, status: 'probationary' })).toBe(true)
    await takeOff(TENANT, ann.id)
    await takeOff('two.test', bea.id)
    expect((await rollOf(TENANT)).map(({ name, status }) => [name, status])).toEqual([['ann at id', 'active'], ['Bea Cole', 'probationary'], ['ben COLE', 'active'], ['Dora Lin', 'active']])
  })

  it('invites everyone with an address, and makes whoever set it up a member', async () => {
    const { openOrganization, organizationOf, sayKind, putDown, rollOf, correct, inviteEveryone, inviteAgain, arrive, notHereYet, findMember, publishedKeys, peopleIn, isBeingSetUp, site } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com, Secretary, 2019-04-12\nCleo Day, cleo@example.com\nDora Lin'))
    const [ann] = await rollOf(TENANT)
    await correct(TENANT, ann.id, { ...ann, roles: ['President'] })
    id.accountOf = (email) => (email === 'ben@example.com' ? 'b2' : email.split('@')[0])
    // Nobody takes their place before they are invited to.
    expect(await arrive(site, session('ben'))).toBeUndefined()

    // With none sent it is not set up, and it can be tried again.
    vi.spyOn(console, 'error').mockImplementation(() => {})
    refuse = () => true
    expect(await inviteEveryone(site, session('ann'), 'es')).toEqual({ sent: 0, failed: 3, done: false })
    expect(isBeingSetUp(await organizationOf(TENANT))).toBe(true)
    refuse = (email) => email.startsWith('cleo')
    expect(await inviteEveryone(site, session('ann'), 'es')).toEqual({ sent: 2, failed: 1, done: true })
    expect(isBeingSetUp(await organizationOf(TENANT))).toBe(false)
    expect(await findMember(TENANT, 'ann')).toMatchObject({ roles: ['President'], status: 'active' })

    // Each is signed for one address, with a key the id service can look up.
    const keys = createLocalJWKSet({ keys: await publishedKeys(TENANT) } as never)
    for (const { url, token, body } of asked) {
      expect([url, body.kind, body.spec.url, body.spec.locale]).toEqual(['https://one.test/id/api/v1alpha1/invitations', 'Invitation', site.url, 'es'])
      const { payload } = await jwtVerify(token, keys, { issuer: 'members', audience: 'https://one.test/id', typ: 'fg-invitation+jwt', maxTokenAge: '2m' })
      expect(payload).toMatchObject({ sub: body.spec.email, jti: expect.any(String) })
    }
    expect(asked.map(({ body }) => body.spec.email).sort()).toEqual(['ann@example.com', 'ben@example.com'])

    // Somebody takes the place that has their address, once it is proven theirs.
    expect(await arrive(site, session('ben', { emailVerified: false }))).toBeUndefined()
    expect(await arrive(site, session('stranger'))).toBeUndefined()
    expect(await arrive(site, session('b2', { email: 'Ben@Example.com' }))).toMatchObject({ sub: 'b2', roles: ['Secretary'], joinedAt: new Date('2019-04-12T12:00:00Z') })
    expect(await arrive(site, session('b3', { email: 'ben@example.com' }))).toBeUndefined()
    // The id service was told before anybody was invited, and says it of him.
    expect(id.founded).toEqual([{ account: 'ann', position: { id: 'president', title: 'President' }, from: null }, { email: 'ben@example.com', position: { id: 'secretary', title: 'Secretary' }, from: null }])
    const { changesOf } = await import('@fairgarden/members/lib/membership')
    expect(await changesOf(TENANT, 'b2')).toMatchObject([{ added: ['Secretary'], through: 'id', because: null }])
    // Once they have, the list has no other for them.
    expect(await arrive(site, session('b2', { email: 'cleo@example.com' }))).toBeUndefined()

    // The rest are who has not come yet: one was never sent hers.
    const [cleo, dora] = await notHereYet(TENANT)
    expect([cleo, dora]).toMatchObject([{ name: 'Cleo Day', invitedAt: null }, { name: 'Dora Lin', email: null }])
    refuse = () => false
    expect(await inviteAgain(site, dora, undefined)).toBe(false)
    expect(await inviteAgain(site, cleo, undefined)).toBe(true)
    expect(asked.at(-1)!.body.spec).toEqual({ email: 'cleo@example.com', url: site.url })
  })

  it('sends each invitation once, however often it is pressed, and finishes one that was cut off', async () => {
    const { openOrganization, organizationOf, sayKind, putDown, inviteEveryone, isBeingSetUp, findMember, peopleIn, site } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await putDown(TENANT, peopleIn(Array.from({ length: 12 }, (_, at) => `Person ${at}, p${at}@example.com`).join('\n')))
    const pressed = await Promise.all([inviteEveryone(site, session('ann'), undefined), inviteEveryone(site, session('ann'), undefined)])
    expect(pressed.reduce((all, { sent }) => all + sent, 0)).toBe(13)
    expect(asked.map(({ body }) => body.spec.email).sort()).toEqual([...new Set(asked.map(({ body }) => body.spec.email))].sort())
    expect(asked).toHaveLength(13)

    // As it is left by a server that went away after the last of them was sent.
    await database.pool.query("update members_organizations set set_up_at = null; update members_roll set invited_at = now() - interval '2 minutes'; delete from members_members")
    expect(isBeingSetUp(await organizationOf(TENANT))).toBe(true)
    expect(await inviteEveryone(site, session('ann'), undefined)).toEqual({ sent: 0, failed: 0, done: true })
    expect(isBeingSetUp(await organizationOf(TENANT))).toBe(false)
    expect(await findMember(TENANT, 'ann')).toMatchObject({ status: 'active' })
  })

  it('leaves what people are to the organization as it was once it is set up, and only who they are to put right', async () => {
    const { openOrganization, sayKind, putDown, rollOf, correct, inviteEveryone, arrive, yetToGive, peopleIn, site } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com, Secretary, 2019-04-12'))
    await inviteEveryone(site, session('ann'), undefined)
    const ben = (await rollOf(TENANT)).find(({ name }) => name === 'Ben Cole')!
    expect(await correct(TENANT, ben.id, { name: 'Ben Coles', email: 'coles@example.com', roles: ['President'], since: null, status: 'probationary' })).toBe(true)
    expect((await rollOf(TENANT)).find(({ id }) => id === ben.id)).toMatchObject({ name: 'Ben Coles', email: 'coles@example.com', roles: [], positions: [{ title: 'Secretary', isUntold: true }], since: new Date('2019-04-12T12:00:00Z'), status: 'active', invitedAt: null })
    expect(await yetToGive(TENANT)).toEqual([])
    // They are here, and nobody at the id service knows of it: that is there to be read until they have it.
    expect(await arrive(site, session('coles'))).toMatchObject({ roles: [] })
    expect(await yetToGive(TENANT)).toEqual([{ id: ben.id, name: 'Ben Coles', positions: ['Secretary'] }])
    await database.pool.query(`update members_members set roles = '["The Secretary"]' where sub = 'coles'`)
    expect(await yetToGive(TENANT)).toEqual([])
  })

  it('gives somebody who is a member already what the list says of them', async () => {
    const { openOrganization, sayKind, putDown, inviteEveryone, admitMember, arrive, findMember, peopleIn, site } = await load()
    await admitMember(TENANT, { sub: 'ben', email: 'ben@example.com', name: 'Ben', status: 'probationary' })
    await admitMember(TENANT, { sub: 'cy', email: 'cy@example.com', name: 'Cy', status: 'active' })
    await database.pool.query(`update members_members set roles = '["Tool Committee"]' where sub = 'ben'; update members_members set status = 'suspended' where sub = 'cy'`)
    // Meetings can have named any of them, just now too.
    const undo = await onlyOneAtATime(database.pool)
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com, Treasurer, 2019-04-12\nCy Dee, cy@example.com, President'))
    await inviteEveryone(site, session('ann'), undefined)
    expect(await arrive(site, session('ben'))).toMatchObject({ roles: ['Treasurer', 'Tool Committee'], status: 'active', joinedAt: new Date('2019-04-12T12:00:00Z') })
    await arrive(site, session('cy'))
    expect(await findMember(TENANT, 'cy')).toMatchObject({ status: 'suspended', roles: ['President'] })
    await undo()
  })

  it('starts again where the id service has, with the same list', async () => {
    const { openOrganization, organizationOf, sayKind, putDown, inviteEveryone, rollOf, peopleIn, site } = await load()
    await openOrganization(TENANT, 'ann')
    await sayKind(TENANT, session('ann'), { kind: 'existing', advises: false })
    await putDown(TENANT, peopleIn('Ben Cole, ben@example.com'))
    await inviteEveryone(site, session('ann'), undefined)
    // A sign-in that was on its way when it was set up changes nothing.
    await openOrganization(TENANT, 'ann')
    expect((await organizationOf(TENANT))!.setUpAt).not.toBeNull()

    await openOrganization(TENANT, 'ann-again')
    expect(await organizationOf(TENANT)).toMatchObject({ organizer: 'ann-again', kind: null, setUpAt: null })
    await sayKind(TENANT, session('ann-again', { email: 'ann@example.com' }), { kind: 'existing', advises: false })
    expect((await rollOf(TENANT)).map(({ name, claimedBy, invitedAt }) => [name, claimedBy, invitedAt])).toEqual([['ann at id', 'ann-again', null], ['Ben Cole', null, null]])
  })

  it('waits for documents only where procedure would bring them', async () => {
    const alone = await load()
    expect(await alone.hasRules(alone.site)).toBe(true)
    expect(await alone.foundersIn(alone.site)).toBeUndefined()
    const beside = await load({ FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure' })
    expect(await beside.hasRules(beside.site)).toBe(false)
    if (!hasOpa) return
    const ruled = await load({ FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure', ...organization() })
    expect(await ruled.hasRules(ruled.site)).toBe(true)
  })
})
