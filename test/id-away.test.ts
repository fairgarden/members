import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDatabase } from './helpers/database'

/** The cookies a browser would send back. */
const jar = new Map<string, { value: string }>()
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    getAll: () => [...jar].map(([name, { value }]) => ({ name, value })),
    set: (name: string, value: string) => jar.set(name, { value }),
    delete: ({ name }: { name: string }) => jar.delete(name),
  }),
}))

const HOST = 'one.test'

describe('an id service that is slow, or away', () => {
  useDatabase()

  /** What it does with whoever asks: it says what it can do, and hangs up or says nothing at the rest; or nothing at all. */
  let does: 'hang up' | 'say nothing' | 'nothing at all' = 'nothing at all'
  let asked = 0
  let issuer = ''
  const server = http.createServer((req, res) => {
    asked += 1
    if (does === 'nothing at all') return
    if (req.url?.includes('.well-known')) {
      res.setHeader('content-type', 'application/json')
      const at = (path: string) => `${issuer}/${path}`
      res.end(JSON.stringify({ issuer, authorization_endpoint: at('auth'), token_endpoint: at('token'), pushed_authorization_request_endpoint: at('par'), jwks_uri: at('jwks'), scopes_supported: ['openid', 'email_shown'] }))
    } else if (does === 'hang up') req.socket.destroy()
  })
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, resolve))
    issuer = `http://localhost:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })
  beforeEach(() => {
    vi.resetModules()
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    jar.clear()
    asked = 0
    Object.assign(process.env, { FG_MEMBERS_SECRET: 'a-test-secret', FG_MEMBERS_ID_URL: issuer, FG_MEMBERS_URL: `https://${HOST}`, FG_TENANT: HOST })
    return () => {
      vi.restoreAllMocks()
      delete process.env.FG_TENANT
      delete process.env.FG_MEMBERS_URL
    }
  })

  const timed = async <T>(run: () => Promise<T>): Promise<[T, number]> => {
    const from = performance.now()
    return [await run(), performance.now() - from]
  }
  const from = (path: string, referer?: string) => new Request(`https://${HOST}${path}`, { headers: { host: HOST, 'x-forwarded-proto': 'https', ...(referer ? { referer } : {}) } })
  const params = { params: Promise.resolve({ tenant: `host~${HOST}` }) }
  const signedIn = async () => {
    const { resolveSite } = await import('@fairgarden/members/lib/site')
    const { startSession } = await import('@fairgarden/members/lib/session')
    await startSession(resolveSite(`host~${HOST}`, from('/').headers)!, { sub: 'ana', email: 'ana@example.com', emailVerified: true, name: null }, { isMember: true })
  }

  it('holds a page once, and not again for a minute, while it is still asked', async () => {
    does = 'nothing at all'
    const { canShow } = await import('@fairgarden/members/lib/auth')
    const [first, waited] = await timed(() => canShow({ issuer }))
    expect(first).toBe(false)
    expect(waited).toBeGreaterThan(1900)
    for (let load = 0; load < 3; load += 1) {
      const [then, held] = await timed(() => canShow({ issuer }))
      expect(then).toBe(false)
      expect(held).toBeLessThan(200)
    }
    expect(asked).toBeGreaterThan(0)
  })

  it('is known as soon as it has said, whatever becomes of it', async () => {
    does = 'hang up'
    const { canShow } = await import('@fairgarden/members/lib/auth')
    expect(await canShow({ issuer })).toBe(true)
    does = 'nothing at all'
    expect(await canShow({ issuer })).toBe(true)
    expect(asked).toBe(1)
  })

  it('sends whoever would choose what to show back to their profile, in its language, which says so', async () => {
    does = 'hang up'
    await signedIn()
    const { GET } = await import('../app/[tenant]/auth/show/route')
    const response = await GET(from('/auth/show', `https://${HOST}/ar/profile`), params)
    expect([response.status, response.headers.get('location')]).toEqual([303, `https://${HOST}/ar/profile#from-account`])
    expect(jar.get('fg_members_shown')?.value).toBe('unreachable')
    expect([...jar.keys()].filter((name) => name.startsWith('fg_members_flow'))).toEqual([])
    // Another site's page says nothing of the language.
    const elsewhere = await GET(from('/auth/show', 'https://elsewhere.test/ar/profile'), params)
    expect(elsewhere.headers.get('location')).toBe(`https://${HOST}/profile#from-account`)
  })

  it('sends whoever would sign in home, which says so, with the referral they came by', async () => {
    does = 'hang up'
    const { GET } = await import('../app/[tenant]/auth/login/route')
    const response = await GET(from('/auth/login?returnTo=/?referral=abc'), params)
    expect([response.status, response.headers.get('location')]).toEqual([303, `https://${HOST}/?referral=abc&error=unreachable`])
    expect([...jar.keys()]).toEqual(['fg_members_wanted'])
  })

  it('keeps nobody waiting for more than ten seconds', async () => {
    does = 'say nothing'
    const { GET } = await import('../app/[tenant]/auth/login/route')
    const [response, waited] = await timed(() => GET(from('/auth/login?returnTo=/'), params))
    expect(response.headers.get('location')).toBe(`https://${HOST}/?error=unreachable`)
    expect(waited).toBeGreaterThan(9000)
    expect(waited).toBeLessThan(12_000)
  })
})
