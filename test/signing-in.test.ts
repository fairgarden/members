import { randomUUID } from 'node:crypto'
import { inspect } from 'node:util'
import { EncryptJWT, type JWK } from 'jose'
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import { EVENTS_PATH, sendEvent, TOKEN_CLAIMS_CHANGE } from '@fairgarden/policy/signals'
import type { Known } from '@fairgarden/members/lib/session'
import { useDatabase } from './helpers/database'
import { useIdService, type Says } from './helpers/id-service'

/**
 * Signing in, what ends that before its time, and what changes meanwhile of
 * what somebody shares: by the requests a browser makes and the events the id
 * service sends, each signed with its keys.
 */

/** The browser whose request is being answered. */
let jar = new Map<string, string>()
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    getAll: () => [...jar].map(([name, value]) => ({ name, value })),
    set: (name: string, value: string) => void jar.set(name, value),
    delete: ({ name }: { name: string }) => void jar.delete(name),
  }),
}))
/** What is done once somebody has their answer: nobody waits for it. */
const afterwards: Promise<unknown>[] = []
vi.mock('next/server', () => ({ after: (work: () => Promise<unknown>) => void afterwards.push(Promise.resolve().then(work)) }))

// eslint-disable-next-line react-hooks/rules-of-hooks -- no hook of React’s
const database = useDatabase()
// eslint-disable-next-line react-hooks/rules-of-hooks -- nor this one
const id = useIdService()
const TENANT = 'elm.example'
const URL_HERE = `https://${TENANT}`
const params = { params: Promise.resolve({ tenant: `host~${TENANT}` }) }

type Handler = (request: Request, context: typeof params) => Promise<Response>
const handler = async (route: Promise<unknown>, method: 'GET' | 'POST') => ((await route) as Record<string, Handler>)[method]
const routes: Record<string, (() => Promise<Handler>) | undefined> = {
  'GET /auth/login': () => handler(import('../app/[tenant]/auth/login/route'), 'GET'),
  'GET /auth/callback': () => handler(import('../app/[tenant]/auth/callback/route'), 'GET'),
  'GET /auth/show': () => handler(import('../app/[tenant]/auth/show/route'), 'GET'),
  'POST /auth/logout': () => handler(import('../app/[tenant]/auth/logout/route'), 'POST'),
  'POST /auth/met': () => handler(import('../app/[tenant]/auth/met/route'), 'POST'),
  [`POST ${EVENTS_PATH}`]: () => handler(import('../app/api/[tenant]/v1alpha1/securityevents/route'), 'POST'),
}
const ask = async (input: string | URL | Request, init?: RequestInit): Promise<Response> => {
  const request = new Request(input, init)
  request.headers.set('host', TENANT)
  request.headers.set('x-forwarded-proto', 'https')
  const { pathname } = new URL(request.url)
  return (await routes[`${request.method} ${pathname}`]!())(request, params)
}

const browser = (cookies = new Map<string, string>()) => {
  const by = async <Result>(what: () => Promise<Result>): Promise<Result> => {
    jar = cookies
    return what()
  }
  const self = {
    cookies,
    open: (path: string, headers?: Record<string, string>) => by(() => ask(`${URL_HERE}${path}`, { headers })),
    /** Off to the id service; and what brings them back from there. To sign in, once nobody is signed in here any more. */
    leave: async (says: Says, from = '/auth/login?returnTo=/') => {
      if (from.startsWith('/auth/login')) for (const name of ['fg_members_session', 'fg_members_came']) cookies.delete(name)
      const back = id.letIn((await self.open(from)).headers.get('location')!, says)
      return async () => (await self.open(`/auth/callback?${back}`)).headers.get('location')
    },
    signIn: async (says: Says, from?: string) => (await self.leave(says, from))(),
    /** The same by the button on the page that says it did not work. */
    tryAgain: async (says: Says) => self.signIn(says, toSignIn((await self.kept()) ?? '/')),
    /** The page they were on or on the way to. */
    kept: () => by(async () => (await import('@fairgarden/members/lib/session')).wantedPage(site())),
    signOut: () => by(() => ask(`${URL_HERE}/auth/logout`, { method: 'POST' })),
    /** That they met whoever has this username, as the page at that address posts it. */
    met: (address: string) => by(() => ask(`${URL_HERE}/auth/met`, { method: 'POST', body: new URLSearchParams({ address, locale: 'en' }) })),
    /** Who every page takes them for. */
    known: (): Promise<Known> => by(async () => (await import('@fairgarden/members/lib/session')).knownSession(site())),
    isIn: async () => (await self.known()).session !== undefined,
  }
  return self
}

let site: () => import('@fairgarden/members/lib/site').Site
let members: typeof import('@fairgarden/members/lib/members')

const seconds = () => Math.floor(Date.now() / 1000)
const later = (by: number) => new Date(Date.now() + by * 1000)
/** The id service, saying something that happened. */
const tell = (event: Parameters<typeof id.tell>[2]) => id.tell(TENANT, URL_HERE, event, ask as typeof fetch)
const changed = (sub: string, claims: Record<string, string | boolean | null>, at = new Date()) => tell({ kind: 'claims-changed', sub, at, claims })
const somebody = (sub: string, more: Partial<Says> = {}): Says => ({ sub, name: `${sub} legal`, nickname: sub, email: `${sub}@example.com`, email_verified: true, ...more })
const join = (sub: string, status: 'active' | 'probationary' = 'active') => members.admitMember(TENANT, { sub, email: `${sub}@example.com`, name: `${sub} legal`, nickname: sub, status })
const rowsOf = async (table: string, sub: string) => (await database.pool.query(`select * from ${table} where tenant = $1 and sub = $2`, [TENANT, sub])).rows
const memberIs = async (sub: string) => (await members.findMember(TENANT, sub))!
const ended = `${URL_HERE}/?error=ended_meanwhile`
const toSignIn = (page: string) => `/auth/login?${new URLSearchParams({ returnTo: page })}`
/** Where an answer sends somebody. */
const where = async (answer: Promise<Response>) => (await answer).headers.get('location')
/** What a log has of this. */
const inWords = (logged: unknown[]) => logged.map((one) => inspect(one, { depth: 9 })).join('\n')
/** Without one of its tables. */
const without = async <Result>(table: string, run: () => Promise<Result>): Promise<Result> => {
  await database.pool.query(`alter table ${table} rename to ${table}_away`)
  try {
    return await run()
  } finally {
    await database.pool.query(`alter table ${table}_away rename to ${table}`)
  }
}

beforeAll(async () => {
  for (const name of ['VERCEL', 'VERCEL_ENV', 'FG_TENANT', 'FG_MEMBERS_URL', 'FG_MEMBERS_PROCEDURE_URL']) vi.stubEnv(name, '')
  vi.stubEnv('FG_MEMBERS_SECRET', 'session-secret')
  vi.stubEnv('FG_POLICY_BUNDLE', 'none')
  members = await import('@fairgarden/members/lib/members')
  const { resolveSite } = await import('@fairgarden/members/lib/site')
  site = () => resolveSite(`host~${TENANT}`, new Headers({ host: TENANT, 'x-forwarded-proto': 'https' }))!
})
afterEach(async () => {
  await Promise.all(afterwards.splice(0))
  vi.useRealTimers()
  vi.restoreAllMocks()
})
afterAll(() => vi.unstubAllEnvs())

describe('somebody who is not signed in', () => {
  it('is sent to the id service, from a page they open and from nothing else', async () => {
    const here = browser()
    const answer = await here.open(toSignIn('/list?page=3'), { 'sec-fetch-mode': 'navigate', 'sec-fetch-dest': 'document' })
    expect([answer.status, new URL(answer.headers.get('location')!).pathname]).toEqual([303, `/${TENANT}/auth`])
    const other = browser()
    const fetched = await other.open(toSignIn('/list'), { 'sec-fetch-mode': 'cors', 'sec-fetch-dest': 'empty' })
    expect([fetched.status, fetched.headers.get('location'), other.cookies.size]).toEqual([204, null, 0])
  })

  it('comes back to that very page', async () => {
    const here = browser()
    expect(await here.signIn(somebody('eli'), toSignIn('/list?page=3'))).toBe(`${URL_HERE}/list?page=3`)
    expect(await here.signIn(somebody('eli'), toSignIn('/?referral=abc'))).toBe(`${URL_HERE}/?referral=abc`)
    // Whoever is in already can have it looked at again who they are, a moment later too.
    expect(await where(here.open(toSignIn('/hours')))).toContain('/auth?')
  })

  it('signs in from several tabs at once, each to its own page', async () => {
    const here = browser()
    const [one, two, three] = [await here.leave(somebody('eli'), toSignIn('/list')), await here.leave(somebody('eli'), toSignIn('/hours')), await here.leave(somebody('eli'), toSignIn('/dues'))]
    expect(await two()).toBe(`${URL_HERE}/hours`)
    // One whose own cookie is gone is in all the same by now, and says nothing of it.
    const names = [...here.cookies.keys()].filter((name) => name.startsWith('fg_members_flow_')).sort()
    here.cookies.delete(names[0])
    expect(await one()).toBe(`${URL_HERE}/list`)
    expect(await three()).toBe(`${URL_HERE}/dues`)
    expect(await here.isIn()).toBe(true)
  })

  it('is not sent round and round where the browser keeps no session, and can try again', async () => {
    const here = browser()
    await here.signIn(somebody('eli'), toSignIn('/list'))
    here.cookies.delete('fg_members_session')
    expect(await where(here.open(toSignIn('/list')))).toBe(`${URL_HERE}/?error=not_kept`)
    expect(await here.tryAgain(somebody('eli'))).toBe(`${URL_HERE}/list`)
    // Signing out is no such thing: they may be somebody else a moment later.
    await here.signOut()
    expect(await where(here.open(toSignIn('/list')))).toContain('/auth?')
  })

  it('is told so where a session was over as it began', async () => {
    const here = browser()
    await here.signIn(somebody('eli', { iat: seconds() - 9 }), toSignIn('/list'))
    await tell({ kind: 'sessions-ended', sub: 'eli', at: new Date() })
    expect(await where(here.open(toSignIn('/list')))).toBe(ended)
  })

  it('is told why it did not work, and the page they were after is kept', async () => {
    const page = '/profile#from-account'
    const begin = async (to = page) => {
      const here = browser()
      const back = id.letIn((await where(here.open(toSignIn(to))))!, somebody('eli'))
      return { here, state: back.get('state')! }
    }
    const cancelled = await begin()
    expect(await where(cancelled.here.open(`/auth/callback?${new URLSearchParams({ error: 'access_denied', state: cancelled.state })}`))).toBe(`${URL_HERE}/?error=access_denied`)
    expect(await cancelled.here.kept()).toBe(page)

    // Whoever was asked to join is still by that member, in the address as well: a browser that keeps nothing has only that.
    const referred = await begin('/?referral=abc')
    expect(await where(referred.here.open(`/auth/callback?${new URLSearchParams({ error: 'access_denied', state: referred.state })}`))).toBe(`${URL_HERE}/?referral=abc&error=access_denied`)

    // A browser that keeps no cookies at all, and one that somebody left open over lunch.
    const none = await begin()
    none.here.cookies.clear()
    expect(await where(none.here.open(`/auth/callback?${new URLSearchParams({ code: 'any', state: none.state })}`))).toBe(`${URL_HERE}/?error=not_kept`)
    const late = await begin()
    late.here.cookies.clear()
    vi.useFakeTimers({ now: Date.now() + 11 * 60_000, toFake: ['Date'] })
    expect(await where(late.here.open(`/auth/callback?${new URLSearchParams({ code: 'any', state: late.state })}`))).toBe(`${URL_HERE}/?error=expired`)
    expect(await late.here.kept()).toBe(page)
  })

  it('is told so where the id service cannot be reached', async () => {
    const here = browser()
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    id.down = true
    try {
      expect(await where(here.open(toSignIn('/list')))).toBe(`${URL_HERE}/?error=unreachable`)
    } finally {
      id.down = false
    }
    expect([...here.cookies.keys()]).toEqual(['fg_members_wanted'])
    expect(inWords(logged.mock.calls.flat())).toContain('could not be asked to sign somebody in')
    expect(await here.tryAgain(somebody('lea'))).toBe(`${URL_HERE}/list`)
    expect(here.cookies.has('fg_members_wanted')).toBe(false)
  })
})

describe('signing out', () => {
  it('ends a copy of the cookie as well, and no other session of theirs', async () => {
    const [here, elsewhere] = [browser(), browser()]
    await join('ana')
    expect(await here.signIn(somebody('ana', { iat: seconds() - 5 }))).toBe(`${URL_HERE}/`)
    await elsewhere.signIn(somebody('ana'))
    const copy = browser(new Map(here.cookies))
    expect(await copy.known()).toMatchObject({ session: { sub: 'ana' }, member: { sub: 'ana' } })

    // Where they stay: it says so, and nothing sends them on from there.
    const out = new URL((await where(here.signOut()))!)
    expect([out.pathname, out.searchParams.has('id_token_hint'), out.searchParams.has('post_logout_redirect_uri')]).toEqual([`/${TENANT}/session/end`, true, false])
    expect(here.cookies.has('fg_members_session')).toBe(false)
    expect([await copy.known(), await elsewhere.isIn()]).toEqual([{ over: true }, true])
    // Nor is it anybody's at any other door: to choose what to show, or to say whom they met.
    expect((await copy.open('/auth/show')).headers.get('location')).toBe(`${URL_HERE}/profile#from-account`)
    await join('mia')
    await changed('mia', { preferred_username: 'mia' })
    expect((await copy.met('mia')).headers.get('location')).toContain(`${id.issuer(TENANT)}/auth?`)
    expect(await rowsOf('members_meetings', 'ana')).toEqual([])
  })

  it('ends one of somebody who is no member the same', async () => {
    const here = browser()
    await here.signIn(somebody('gus'))
    const copy = browser(new Map(here.cookies))
    expect(await copy.known()).toMatchObject({ session: { sub: 'gus' } })
    expect((await copy.known()).member).toBeUndefined()
    await here.signOut()
    expect(await copy.known()).toEqual({ over: true })
  })

  it('signs this browser out where the list cannot be written, and says so in the log with nothing of whose it is', async () => {
    const here = browser()
    await here.signIn(somebody('ora'))
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await without('members_revocations', async () => expect((await here.signOut()).status).toBe(303))
    expect(here.cookies.has('fg_members_session')).toBe(false)
    expect(inWords(logged.mock.calls.flat())).toContain('42P01')
    expect(inWords(logged.mock.calls.flat())).not.toMatch(/elm\.example|\bora\b/)
  })

  it('is out of this service alone while the id service cannot be reached, and says so', async () => {
    const here = browser()
    await here.signIn(somebody('sky'))
    const copy = browser(new Map(here.cookies))
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // One that has never reached it, too.
    vi.resetModules()
    id.down = true
    try {
      const answer = await here.signOut()
      expect([answer.status, answer.headers.get('location')]).toEqual([303, `${URL_HERE}/?error=signed_out_here`])
    } finally {
      id.down = false
    }
    expect([here.cookies.has('fg_members_session'), await copy.known()]).toEqual([false, { over: true }])
  })
})

describe('the id service saying that sessions are over', () => {
  it('ends every one from before then, and none from after', async () => {
    const [one, two, after] = [browser(), browser(), browser()]
    await join('bea')
    await one.signIn(somebody('bea', { iat: seconds() - 60 }))
    await two.signIn(somebody('bea', { iat: seconds() - 30 }))
    await tell({ kind: 'sessions-ended', sub: 'bea', at: later(-20) })
    expect([await one.known(), await two.known()]).toEqual([{ over: true }, { over: true }])
    // What they are to the organization has not changed by that.
    expect(await memberIs('bea')).toMatchObject({ status: 'active', nickname: 'bea' })

    await after.signIn(somebody('bea', { iat: seconds() - 10 }))
    expect(await after.isIn()).toBe(true)
    // Again, and one that is older and late: neither moves it, on or back.
    await tell({ kind: 'sessions-ended', sub: 'bea', at: later(-20) })
    await tell({ kind: 'sessions-ended', sub: 'bea', at: later(-45) })
    expect([await one.isIn(), await two.isIn(), await after.isIn()]).toEqual([false, false, true])
  })

  it('ends one sign-in, by its `sid`, and no other', async () => {
    const [one, same, other, unsaid] = [browser(), browser(), browser(), browser()]
    await one.signIn(somebody('cas', { sid: 'first', iat: seconds() - 4 }))
    await same.signIn(somebody('cas', { sid: 'first', iat: seconds() - 3 }))
    await other.signIn(somebody('cas', { sid: 'second', iat: seconds() - 2 }))
    await unsaid.signIn(somebody('cas', { iat: seconds() - 1 }))
    await tell({ kind: 'sign-in-ended', sub: 'cas', at: new Date(), sid: 'first' })
    expect(await Promise.all([one, same].map((each) => each.known()))).toEqual([{ over: true }, { over: true }])
    expect([await other.isIn(), await unsaid.isIn()]).toEqual([true, true])
  })

  it.each([
    ['all of somebody’s', () => tell({ kind: 'sessions-ended', sub: 'dee', at: new Date() })],
    ['that sign-in', () => tell({ kind: 'sign-in-ended', sub: 'dee', at: new Date(), sid: 'dee-at-id' })],
  ])('begins none that is over already: %s, while somebody who was never here is on the way back', async (_what, end) => {
    const here = browser()
    const back = await here.leave(somebody('dee', { sid: 'dee-at-id', iat: seconds() - 2 }), '/auth/login?returnTo=/hours')
    id.meanwhile = end
    expect(await back()).toBe(ended)
    expect([...here.cookies.keys()]).toEqual(['fg_members_wanted'])
    // Nothing that sign-in told is kept, either.
    expect(await rowsOf('members_people', 'dee')).toEqual([])
    expect(await here.kept()).toBe('/hours')
    // Nothing is in the way of signing in anew.
    await database.pool.query("update members_revocations set before = before - interval '10 seconds'")
    expect(await here.signIn(somebody('dee', { sid: 'dee-again' }), '/auth/login?returnTo=/hours')).toBe(`${URL_HERE}/hours`)
    expect(await here.isIn()).toBe(true)
    await database.pool.query('delete from members_revocations')
  })

  it('sends whoever was to say whom they met back to that address, and says nothing in their name', async () => {
    const here = browser()
    const logged = (await here.met('mia')).headers.get('location')!
    const back = id.letIn(logged, somebody('nat', { iat: seconds() - 2 }))
    id.meanwhile = () => tell({ kind: 'sessions-ended', sub: 'nat', at: new Date() })
    expect((await here.open(`/auth/callback?${back}`)).headers.get('location')).toBe(ended)
    expect(await here.kept()).toBe('/mia')
    expect(await rowsOf('members_meetings', 'nat')).toEqual([])
  })

  it('takes what they chose to show from nobody whose session ended as they chose', async () => {
    const here = browser()
    await join('eve')
    await here.signIn(somebody('eve', { iat: seconds() - 9 }))
    const back = await here.leave({ sub: 'eve', iat: seconds() - 2, email_shown: 'eve@example.com' }, '/auth/show')
    id.meanwhile = () => tell({ kind: 'sessions-ended', sub: 'eve', at: new Date() })
    expect(await back()).toBe(`${URL_HERE}/?error=session_ended`)
    expect(await memberIs('eve')).toMatchObject({ shownEmail: null })
    // Nor is anybody signed in by calling that off.
    await here.signIn(somebody('eve', { iat: seconds() + 9 }))
    const state = new URL((await where(here.open('/auth/show')))!).searchParams.get('state') ?? id.letIn((await where(here.open('/auth/show')))!, { sub: 'eve' }).get('state')!
    here.cookies.delete('fg_members_session')
    expect(await where(here.open(`/auth/callback?${new URLSearchParams({ error: 'access_denied', state })}`))).toBe(`${URL_HERE}/?error=signed_out`)
  })
})

describe('an ID token from later than now', () => {
  it('lets nobody in, says in the log which clocks to look at, and leaves everything as it is', async () => {
    const here = browser()
    await join('pia')
    const known = await rowsOf('members_people', 'pia')
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const tooSoon = { iat: seconds() + 120, nickname: 'Too Soon', sid: 'pia-at-id' }
    expect(await here.signIn(somebody('pia', tooSoon))).toBe(`${URL_HERE}/?error=sign_in_failed`)
    expect([await here.isIn(), (await memberIs('pia')).nickname, await rowsOf('members_people', 'pia')]).toEqual([false, 'pia', known])
    expect(inWords(logged.mock.calls.flat())).toContain('The clock of the id service is more than 60 seconds ahead of this one')
    expect(inWords(logged.mock.calls.flat())).not.toMatch(/elm\.example|\bpia\b|Too Soon/)
    // Nor what somebody who is signed in chose to show.
    await here.signIn(somebody('pia', { iat: seconds() - 9 }))
    expect(await here.signIn({ ...tooSoon, sub: 'pia', email_shown: 'pia@example.com' }, '/auth/show')).toBe(`${URL_HERE}/profile#from-account`)
    expect(await memberIs('pia')).toMatchObject({ nickname: 'pia', shownEmail: null })
  })

  it('is taken as far ahead as two clocks can be apart, as an event is', async () => {
    const here = browser()
    expect(await here.signIn(somebody('pia', { iat: seconds() + 50, nickname: 'Pia' }))).toBe(`${URL_HERE}/`)
    expect([await here.isIn(), (await memberIs('pia')).nickname]).toEqual([true, 'Pia'])
  })
})

describe('what a member lets this service know', () => {
  const all = { nickname: 'Fay B.', preferred_username: 'fay-b', email_shown: 'fay@example.com', phone_number_shown: '555 0142' }

  it('is changed at once wherever it is kept, with no signing in', async () => {
    const here = browser()
    await join('fay')
    await here.signIn(somebody('fay', { iat: seconds() - 30, ...all }))
    expect(await memberIs('fay')).toMatchObject({ nickname: 'Fay B.', username: 'fay-b', shownEmail: 'fay@example.com', shownPhone: '555 0142' })
    await changed('fay', { nickname: 'Fay C.', preferred_username: 'fay-c', phone_number_shown: '555 0199', email: 'new@example.com', email_verified: true })
    expect(await memberIs('fay')).toMatchObject({ name: 'fay legal', nickname: 'Fay C.', username: 'fay-c', shownEmail: 'fay@example.com', shownPhone: '555 0199', email: 'new@example.com' })
    expect((await here.known()).session).toMatchObject({ nickname: 'Fay C.', username: 'fay-c', shownPhone: '555 0199', email: 'new@example.com', emailVerified: true })
    // The name tag that was printed before leads to them.
    const { whoGoesBy } = await import('@fairgarden/members/lib/usernames')
    expect([(await whoGoesBy(TENANT, 'fay-b'))?.sub, (await whoGoesBy(TENANT, 'fay-c'))?.sub]).toEqual(['fay', 'fay'])
  })

  it('is gone at once from everywhere the others see it, once they share it no more', async () => {
    const here = browser()
    await changed('fay', { email_shown: null, phone_number_shown: null })
    expect(await memberIs('fay')).toMatchObject({ shownEmail: null, shownPhone: null })
    const { personFor, listingFor } = await import('@fairgarden/members/lib/listing')
    for (const confirms of [true, false]) {
      const looking = { sub: 'ana', confirms, seesList: true }
      expect(await personFor(TENANT, looking, (await memberIs('fay')).id)).toMatchObject({ email: null, phone: null })
      expect(JSON.stringify(await listingFor(TENANT, looking, 'en'))).not.toMatch(/555 0|fay@/)
    }
    // It is in no row about them, whichever table.
    const { rows: tables } = await database.pool.query("select table_name as name from information_schema.columns where table_schema = 'public' and column_name = 'tenant' and table_name like 'members_%'")
    for (const { name } of tables) expect(JSON.stringify((await database.pool.query(`select * from "${name}"`)).rows), name).not.toMatch(/555 01|fay@example/)
    // Neither do they bring it back who come in by an ID token from before.
    await here.signIn(somebody('fay', { iat: seconds() - 20, ...all }))
    expect(await memberIs('fay')).toMatchObject({ nickname: 'Fay C.', username: 'fay-c', shownEmail: null, shownPhone: null, email: 'new@example.com' })
    expect((await here.known()).session).toMatchObject({ nickname: 'Fay C.', shownPhone: null })
  })

  it('leaves the last name, address and username there are where it says that there is none', async () => {
    await changed('fay', { name: null, nickname: null, preferred_username: null, email: null, email_verified: null }, later(1))
    expect(await memberIs('fay')).toMatchObject({ name: 'fay legal', nickname: 'Fay C.', username: 'fay-c', email: 'new@example.com' })
    // And an address that they have yet to prove is theirs is none.
    await changed('fay', { email: 'typo@example.com', email_verified: false }, later(2))
    expect(await memberIs('fay')).toMatchObject({ email: 'new@example.com' })
    // The next there is, is theirs.
    await changed('fay', { nickname: 'Fay D.', preferred_username: 'fay-d' }, later(3))
    expect(await memberIs('fay')).toMatchObject({ nickname: 'Fay D.', username: 'fay-d' })
  })

  it('is that they prefer no name, where it says with that what they go by', async () => {
    await changed('fay', { name: 'Fay Legal', nickname: null, preferred_username: null }, later(4))
    // The address that they had leads to them, and says that name to nobody: they never let it be on a tag.
    expect(await memberIs('fay')).toMatchObject({ name: 'Fay Legal', nickname: null, username: null })
    const { whoGoesBy } = await import('@fairgarden/members/lib/usernames')
    const { nameToAnybody } = await import('@fairgarden/members/lib/meetings')
    expect(await whoGoesBy(TENANT, 'fay-d')).toMatchObject({ sub: 'fay' })
    expect(nameToAnybody(await memberIs('fay'))).toBeNull()
    // Nor does another of those, on its own.
    await changed('fay', { name: 'Fay Newname' }, later(5))
    expect(nameToAnybody(await memberIs('fay'))).toBeNull()
    // Until they say yes to an address with it.
    await changed('fay', { preferred_username: 'fay-newname' }, later(6))
    expect(nameToAnybody(await memberIs('fay'))).toBe('Fay Newname')
  })

  it('is not taken where it has what no database keeps, however often it is sent', async () => {
    await join('nul')
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await expect(changed('nul', { nickname: 'N\0l' })).rejects.toThrow('It answered 400: invalid_request')
    expect(await memberIs('nul')).toMatchObject({ nickname: 'nul' })
    expect(logged).not.toHaveBeenCalled()
  })

  it('has a new address say no name from before it, and lead to them all the same', async () => {
    const { whoGoesBy } = await import('@fairgarden/members/lib/usernames')
    const { nameToAnybody } = await import('@fairgarden/members/lib/meetings')
    await changed('fay', { name: null, nickname: null, preferred_username: null }, later(7))
    expect(nameToAnybody(await memberIs('fay'))).toBe('Fay Newname')
    // An address made of what they go by now, which this service has not heard yet.
    await changed('fay', { preferred_username: 'fay-else' }, later(8))
    expect(nameToAnybody(await memberIs('fay'))).toBeNull()
    for (const address of ['fay-else', 'fay-newname']) expect(await whoGoesBy(TENANT, address)).toMatchObject({ sub: 'fay', name: 'Fay Newname' })
    // As the next sign-in says it.
    await changed('fay', { name: 'Fay Else', nickname: null, preferred_username: 'fay-else' }, later(9))
    expect(await memberIs('fay')).toMatchObject({ name: 'Fay Else', username: 'fay-else' })
    expect(nameToAnybody(await memberIs('fay'))).toBe('Fay Else')
  })

  it.each([
    ['the name that they go by, last', [{ nickname: null }, { preferred_username: null }, { name: 'Rae Legal' }]],
    ['the name that they go by, first', [{ name: 'Rae Legal' }, { preferred_username: null }, { nickname: null }]],
    ['the username, last', [{ nickname: null }, { name: 'Rae Legal' }, { preferred_username: null }]],
  ] as Record<string, string | null>[][][])('is that they prefer no name, wherever in between it hears %s', async (_what, events) => {
    await database.pool.query("delete from members_members where sub = 'rae'")
    await database.pool.query("delete from members_people where sub = 'rae'")
    await members.admitMember(TENANT, { sub: 'rae', email: 'rae@example.com', name: null, nickname: 'Rae', status: 'active' })
    await changed('rae', { preferred_username: 'rae' }, later(-60))
    // All said within one moment, and each of them on its way by itself.
    const at = { nickname: later(-20), preferred_username: later(-20), name: later(-19) }
    for (const claims of events) await changed('rae', claims, at[Object.keys(claims)[0] as keyof typeof at])
    expect(await memberIs('rae')).toMatchObject({ name: 'Rae Legal', nickname: null, username: null })
    // So on their page and in the list, and to nobody who scans the tag that they had.
    const { personFor, listingFor } = await import('@fairgarden/members/lib/listing')
    const { nameToAnybody } = await import('@fairgarden/members/lib/meetings')
    const looking = { sub: 'ana', confirms: false, seesList: true }
    expect(await personFor(TENANT, looking, (await memberIs('rae')).id)).toMatchObject({ name: 'Rae Legal' })
    expect(JSON.stringify(await listingFor(TENANT, looking, 'en'))).toContain('Rae Legal')
    expect(nameToAnybody(await memberIs('rae'))).toBeNull()
  })

  it('goes by each claim, whichever of two comes first', async () => {
    await join('gil')
    const second = later(-10)
    await changed('gil', { nickname: 'Second', phone_number_shown: '2' }, second)
    await changed('gil', { nickname: 'First', phone_number_shown: '1', email_shown: 'gil@example.com' }, later(-20))
    expect(await memberIs('gil')).toMatchObject({ nickname: 'Second', shownPhone: '2', shownEmail: 'gil@example.com' })
    // The same moment again is the same event again.
    await changed('gil', { nickname: 'Not this' }, second)
    const here = browser()
    await here.signIn(somebody('gil', { nickname: 'At sign-in', email_shown: null, phone_number_shown: undefined, iat: seconds() - 15 }))
    // Of what nothing newer is known: nothing is shown but the number.
    expect(await memberIs('gil')).toMatchObject({ nickname: 'Second', shownPhone: '2', shownEmail: null })
  })

  it('is not taken away where the id service has no such thing to say', async () => {
    const { claims, scopes } = id
    await join('hal')
    await changed('hal', { nickname: 'Hal', preferred_username: 'hal', phone_number_shown: '7' }, later(-20))
    try {
      // The release before: it says nothing of the `sid`, nor of what it does not know of.
      Object.assign(id, { claims: ['sub', 'iat', 'name', 'email', 'email_verified'], scopes: ['openid', 'profile', 'email'] })
      vi.resetModules()
      const here = browser()
      await here.signIn({ sub: 'hal', name: 'hal legal', email: 'hal@example.com', email_verified: true })
      expect(await here.known()).toMatchObject({ session: { sub: 'hal', nickname: 'Hal' }, member: { nickname: 'Hal', username: 'hal', shownPhone: '7' } })
      expect((await here.known()).session!.sid).toBeUndefined()
    } finally {
      Object.assign(id, { claims, scopes })
      vi.resetModules()
    }
  })

  it('is looked up anew what the id service has to say, every ten minutes', async () => {
    const here = browser()
    await here.signIn(somebody('gil'))
    const asked = id.asked
    await here.signIn(somebody('gil'))
    expect(id.asked).toBe(asked)
    vi.useFakeTimers({ toFake: ['Date'], now: Date.now() + 11 * 60_000 })
    await here.open('/auth/login?returnTo=/')
    expect(id.asked).toBe(asked + 1)
  })
})

describe('what somebody lets this service know who is no member', () => {
  it('is in their session alone, and as it is by the last that was said of it', async () => {
    const here = browser()
    await here.signIn(somebody('ivy', { iat: seconds() - 20, email_shown: 'ivy@example.com' }))
    expect(await rowsOf('members_people', 'ivy')).toEqual([])
    await changed('ivy', { nickname: 'Ivy L.', email_shown: null })
    expect((await here.known()).session).toMatchObject({ name: 'ivy legal', nickname: 'Ivy L.', email: 'ivy@example.com', emailVerified: true, shownEmail: null })
    // What takes its place is kept for as long as a session of theirs can last, and by no name of theirs.
    const [row] = await rowsOf('members_people', 'ivy')
    expect(row.forget_at - Date.now()).toBeGreaterThan(12.9 * 3_600_000)
    expect(row.forget_at - Date.now()).toBeLessThan(13.1 * 3_600_000)
    // No address: they can't join, until they share one again.
    await changed('ivy', { email: null, email_verified: null }, later(1))
    expect((await here.known()).session).toMatchObject({ emailVerified: false })
    expect((await here.known()).session).not.toHaveProperty('email')
    // One that they have yet to prove is theirs is something else to them: joining says so.
    await changed('ivy', { email: null, email_verified: false }, later(1.5))
    expect((await here.known()).session).toMatchObject({ email: null, emailVerified: false })
    await changed('ivy', { email: 'other@example.com', email_verified: true }, later(2))
    expect((await here.known()).session).toMatchObject({ email: 'other@example.com', emailVerified: true })
  })

  it('is what joining begins with', async () => {
    const here = browser()
    await here.signIn(somebody('ivy', { iat: seconds() - 20, email_shown: 'ivy@example.com' }))
    const known = (await here.known()).session!
    // It changed once more as they pressed.
    await changed('ivy', { nickname: 'Ivy M.', preferred_username: 'ivy-m' }, later(3))
    await members.admitMember(TENANT, { ...known, status: 'active' })
    expect(await memberIs('ivy')).toMatchObject({ nickname: 'Ivy M.', username: 'ivy-m', email: 'other@example.com', shownEmail: null })
    // When they were told of is kept from then on, and what in their own row alone.
    const [row] = await rowsOf('members_people', 'ivy')
    expect(row.forget_at).toBeNull()
    expect(JSON.stringify(row)).not.toMatch(/Ivy M|other@/)
  })

  it('has the username of whoever has just started to join, without another sign-in', async () => {
    const here = browser()
    await here.signIn(somebody('jan', { iat: seconds() - 20 }))
    await members.applyToJoin(TENANT, { sub: 'jan', email: 'jan@example.com', name: 'jan legal' })
    await changed('jan', { name: 'Jan Legal', preferred_username: 'jan' })
    expect(await members.findApplication(TENANT, 'jan')).toMatchObject({ name: 'Jan Legal', email: 'jan@example.com' })
    await members.admitMember(TENANT, { ...(await members.findApplication(TENANT, 'jan'))!, status: 'active' }, { asked: true })
    expect(await memberIs('jan')).toMatchObject({ name: 'Jan Legal', username: 'jan' })
  })

  it('lets nobody in whose address is not proven to be theirs any more, and says so to whoever would', async () => {
    const { applicantOf } = await import('@fairgarden/members/lib/admission')
    const asking = async () => (await members.findApplication(TENANT, 'kim'))!
    const address = async () => (await applicantOf(site(), await asking(), 'Confirm')).email
    const decisions = async () => (await database.pool.query("select * from members_policy_decisions where subject = 'kim'")).rows
    const letIn = async () => members.admitMember(TENANT, { ...(await asking()), status: 'active' }, { asked: true })
    await members.applyToJoin(TENANT, { sub: 'kim', email: 'kim@example.com', name: 'kim legal', toldAt: Date.now() - 20_000 })
    expect(await address()).toBeUndefined()
    const [before, decided] = [await asking(), await decisions()]
    expect(decided).not.toEqual([])

    await changed('kim', { email: null, email_verified: false })
    expect(await address()).toBe('unverified')
    await expect(letIn()).rejects.toThrow(members.AddressUnprovenError)
    // For as long as they ask, though nobody has a session from then any more.
    await database.pool.query("update members_people set forget_at = now() - interval '1 hour' where sub = 'kim'")
    await changed('nia', { nickname: 'Nia K.' })
    await expect(letIn()).rejects.toThrow(members.AddressUnprovenError)
    expect(await members.findMember(TENANT, 'kim')).toBeUndefined()
    // Theirs is as it was, and nothing was decided of it.
    expect({ ...(await asking()), updatedAt: before.updatedAt }).toEqual(before)
    expect(await decisions()).toEqual(decided)

    await changed('kim', { email: null, email_verified: null }, later(1))
    expect(await address()).toBe('unshared')
    await expect(letIn()).rejects.toThrow(members.AddressUnprovenError)
    await changed('kim', { email: 'kim@elsewhere.example', email_verified: true }, later(2))
    expect(await address()).toBeUndefined()
    expect(await letIn()).toMatchObject({ sub: 'kim', email: 'kim@elsewhere.example' })
  })

  it('takes no place in the list of members by an address that is not theirs any more', async () => {
    const { arrive } = await import('@fairgarden/members/lib/arrival')
    await database.pool.query('insert into members_organizations (tenant, organizer, set_up_at) values ($1, $2, now()) on conflict do nothing', [TENANT, 'ana'])
    for (const name of ['kay', 'lou']) await database.pool.query('insert into members_roll (tenant, name, email) values ($1, $2, $3)', [TENANT, name, `${name}@example.com`])
    const here = browser()
    await here.signIn(somebody('kay', { iat: seconds() - 20, email: 'k@example.com' }))
    const before = (await here.known()).session!
    // As they look at a page that was asked for before, theirs becomes one that is on the list; and the other way round.
    await changed('kay', { email: 'kay@example.com', email_verified: true })
    await changed('kay', { email: 'k@example.com', email_verified: true }, later(1))
    expect(await arrive(site(), { ...before, email: 'kay@example.com', emailVerified: true })).toBeUndefined()
    await changed('kay', { email: 'kay@example.com', email_verified: true }, later(2))
    expect(await arrive(site(), (await here.known()).session!)).toMatchObject({ sub: 'kay', email: 'kay@example.com' })
  })
})

describe('the list of what is over', () => {
  const count = async (table: string, where = 'true') => Number((await database.pool.query(`select count(*) from ${table} where tenant = $1 and ${where}`, [TENANT])).rows[0].count)

  it('loses what no longer matters as more comes, a few at a time, and never a member', async () => {
    await database.pool.query('delete from members_revocations')
    await database.pool.query("insert into members_revocations (tenant, kind, id, until) select $1, 'session', 'old ' || n, now() - interval '1 minute' from generate_series(1, 30) n", [TENANT])
    await database.pool.query("insert into members_people (tenant, sub, told, forget_at) select $1, 'old ' || n, '{}', now() - interval '1 minute' from generate_series(1, 30) n", [TENANT])
    // Whom the release before let in, which knows nothing of the day they were to be forgotten by.
    await join('moe')
    await database.pool.query("insert into members_people (tenant, sub, told, forget_at) values ($1, 'moe', $2, now() - interval '1 day') on conflict (tenant, sub) do update set forget_at = excluded.forget_at", [TENANT, { nickname: { at: 5 } }])
    const here = browser()
    await here.signIn(somebody('mel'))
    await here.signOut()
    expect([await count('members_revocations', "id like 'old%'"), await count('members_people', "sub like 'old%'")]).toEqual([10, 10])
    await changed('mel', { nickname: 'Mel' })
    expect([await count('members_revocations', "id like 'old%'"), await count('members_people', "sub like 'old%'")]).toEqual([0, 0])
    expect(await rowsOf('members_people', 'moe')).toHaveLength(1)
    // What still matters stays.
    expect(await count('members_revocations')).toBe(1)
  })

  it('loses all of it once a day, where nothing more comes', async () => {
    await database.pool.query("insert into members_revocations (tenant, kind, id, until) select $1, 'session', 'old ' || n, now() - interval '1 minute' from generate_series(1, 30) n", [TENANT])
    await database.pool.query("insert into members_people (tenant, sub, told, forget_at) select $1, 'old ' || n, '{}', now() - interval '1 minute' from generate_series(1, 30) n", ['quiet.example'])
    await members.applyToJoin(TENANT, { sub: 'pat', email: 'pat@example.com', name: 'Pat', toldAt: Date.now() - 20_000 })
    await database.pool.query("update members_people set forget_at = now() - interval '1 hour' where sub = 'pat'")
    const [over, known] = [await count('members_revocations', 'until > now()'), await count('members_people', 'forget_at > now() or forget_at is null')]
    const { forgetOver } = await import('@fairgarden/members/lib/revocations')
    const { db } = await import('@fairgarden/members/lib/db')
    await forgetOver(await db())
    expect(await rowsOf('members_people', 'pat')).toHaveLength(1)
    expect(await count('members_revocations')).toBe(over)
    // But for whoever asks to join, and a member, whom it is not over for.
    expect(await count('members_people', 'forget_at > now() or forget_at is null')).toBe(known)
    expect((await database.pool.query("select 1 from members_people where tenant = 'quiet.example'")).rows).toEqual([])
  })

  it('has a session of the release before go on until it ends, or everything of theirs does', async () => {
    const { getConfig } = await import('@fairgarden/members/lib/config')
    const old = async (sub: string) => {
      const token = await new EncryptJWT({ tenant: TENANT, sub, email: `${sub}@example.com`, emailVerified: true, name: `${sub} legal`, nickname: sub })
        .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
        .setIssuedAt()
        .setExpirationTime('12h')
        .encrypt(getConfig().sessionKeys[0])
      return browser(new Map([['fg_members_session', token]]))
    }
    const [here, other] = [await old('ned'), await old('ona')]
    expect([await here.isIn(), await other.isIn()]).toEqual([true, true])
    // What was said since is newer than anything in it, whenever that was.
    await changed('ned', { nickname: 'Ned K.' }, new Date(1000))
    expect((await here.known()).session).toMatchObject({ nickname: 'Ned K.', name: 'ned legal' })
    await tell({ kind: 'sign-in-ended', sub: 'ned', at: new Date(), sid: 'whichever' })
    expect(await here.isIn()).toBe(true)
    await tell({ kind: 'sessions-ended', sub: 'ned', at: new Date() })
    expect([await here.isIn(), await other.isIn()]).toEqual([false, true])
    // Signing out ends it in its own browser: it says nothing to list it by.
    await other.signOut()
    expect(other.cookies.has('fg_members_session')).toBe(false)
  })

  it('that cannot be read lets nobody in, and takes nobody for a guest; and nothing it was asked is in the log', async () => {
    const here = browser()
    await join('pia')
    await here.signIn(somebody('pia', { sid: 'pia-at-id' }))
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    await without('members_revocations', async () => {
      const failure = await here.known().then(
        () => undefined,
        (error: unknown) => error
      )
      expect(failure).toBeInstanceOf(Error)
      expect(inWords([failure])).not.toMatch(/pia/)
      // Nor does anybody come in meanwhile.
      const other = browser()
      expect(await other.signIn(somebody('pia'))).toBe(`${URL_HERE}/?error=sign_in_failed`)
      expect(other.cookies.has('fg_members_session')).toBe(false)
      // To their profile, or that address, which says that something is wrong.
      expect((await here.open('/auth/show')).headers.get('location')).toBe(`${URL_HERE}/profile#from-account`)
      expect((await here.met('mia')).headers.get('location')).toBe(`${URL_HERE}/mia`)
      await expect(tell({ kind: 'sessions-ended', sub: 'pia', at: new Date() })).rejects.toThrow(/503/)
    })
    expect(inWords(logged.mock.calls.flat())).not.toMatch(/pia/)
    expect(await here.isIn()).toBe(true)
  })
})

describe('an event', () => {
  it('is taken from nobody but the id service, for this site, and of nothing else is anything done', async () => {
    const event = { kind: 'claims-changed', sub: 'ana', at: later(9), jti: randomUUID(), claims: { nickname: 'Somebody Else' } } as const
    const before = await memberIs('ana')
    const send = (signalling: Partial<Parameters<typeof sendEvent>[0]>) => sendEvent({ issuer: id.issuer(TENANT), key: id.key, to: URL_HERE, fetch: ask as typeof fetch, ...signalling }, event)
    await expect(send({ issuer: `${URL_HERE}/procedure` })).rejects.toThrow(/400/)
    await expect(send({ issuer: id.issuer('two.example') })).rejects.toThrow(/400/)
    await expect(send({ to: 'https://two.example', fetch: ((_: string, init: RequestInit) => ask(`${URL_HERE}${EVENTS_PATH}`, init)) as typeof fetch })).rejects.toThrow(/400/)
    const { generateKeyPairSync } = await import('node:crypto')
    const stranger = { ...(generateKeyPairSync('ec', { namedCurve: 'P-256' }).privateKey.export({ format: 'jwk' }) as JWK), kid: 'id', alg: 'ES256' }
    await expect(send({ key: stranger })).rejects.toThrow(/400/)
    expect((await ask(`${URL_HERE}${EVENTS_PATH}`, { method: 'POST', body: 'no token' })).status).toBe(400)
    expect(await memberIs('ana')).toEqual(before)
    // One that says nothing this service keeps is taken, and leaves nothing.
    await tell({ kind: 'claims-changed', sub: 'never-here', at: new Date(), claims: { birthdate: '1990-01-01' } })
    expect(await rowsOf('members_people', 'never-here')).toEqual([])
    expect(TOKEN_CLAIMS_CHANGE).toContain('token-claims-change')
  })

  it('has it asked which positions somebody holds now, whenever it says that those changed, and is sent again where it cannot be', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const secretary = { account: 'ana', position: { id: 'secretary', title: 'Secretary' }, from: '2027-01-12' }
    const saysHowMany = (positions: number) => changed('ana', { positions } as never, later(9))
    id.positions.held = [secretary]
    await saysHowMany(1)
    expect(await memberIs('ana')).toMatchObject({ roles: ['Secretary'], positions: [{ id: 'secretary', title: 'Secretary', from: '2027-01-12', until: null, meeting: null }] })
    // One was given up and another taken: as many as before.
    id.positions.held = [{ ...secretary, position: { id: 'treasurer', title: 'Treasurer' } }]
    await saysHowMany(1)
    expect((await memberIs('ana')).roles).toEqual(['Treasurer'])
    // The documents have it by another id now, or its last day is another: said with the number that it was, too.
    id.positions.held = [{ ...secretary, position: { id: 'keeper-of-the-accounts', title: 'Treasurer' }, until: '2028-01-11' }]
    await saysHowMany(1)
    expect(await memberIs('ana')).toMatchObject({ roles: ['Treasurer'], positions: [{ id: 'keeper-of-the-accounts', title: 'Treasurer', until: '2028-01-11' }] })
    id.positions.held = []
    // It is away, or can't ask for the documents itself.
    for (const is of ['away', 'busy'] as const) {
      id.positions.is = is
      await expect(saysHowMany(0)).rejects.toThrow(/503/)
      expect((await memberIs('ana')).roles).toEqual(['Treasurer'])
    }
    id.positions.is = 'here'
    await saysHowMany(0)
    expect((await memberIs('ana')).roles).toEqual([])
    // Nothing of it is kept of anybody who is no member, nor asked.
    const asked = id.positions.asked.length
    await changed('never-here', { positions: 1 } as never)
    expect(id.positions.asked).toHaveLength(asked)
    expect(logged).toHaveBeenCalledTimes(2)
  })

  it('is to be sent again where the keys that would tell whose it is cannot be had, or nobody could keep it', async () => {
    const logged = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    // A process that has none of them yet.
    vi.resetModules()
    id.down = true
    try {
      await expect(changed('ana', { nickname: 'Ana Q.' }, later(10))).rejects.toThrow(/50\d/)
    } finally {
      id.down = false
      vi.resetModules()
    }
    await without('members_people', () => expect(changed('ana', { nickname: 'Ana Q.' }, later(10))).rejects.toThrow(/503/))
    expect(inWords(logged.mock.calls.flat())).not.toMatch(/Ana Q/)
    await changed('ana', { nickname: 'Ana Q.' }, later(10))
    expect(await memberIs('ana')).toMatchObject({ nickname: 'Ana Q.' })
  })

  it('and a profile that is saved at the same moment are both kept', async () => {
    const [{ drawnFor, saveProfile }, { typedOf }] = [await import('@fairgarden/members/lib/saving'), await import('@fairgarden/members/lib/profile')]
    const before = await memberIs('ana')
    await Promise.all([
      changed('ana', { nickname: 'Ana Z.', phone_number_shown: '555 0177' }, later(11)),
      saveProfile(TENANT, 'ana', { whose: before.id, typed: { ...typedOf(before, 'en'), bio: 'I grow beans.' }, drawn: drawnFor(before), locale: 'en' }),
    ])
    expect(await memberIs('ana')).toMatchObject({ nickname: 'Ana Z.', shownPhone: '555 0177', bio: 'I grow beans.' })
  })
})
