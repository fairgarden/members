import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** The cookies a browser would send back, and what was set on them. */
const jar = new Map<string, { value: string; path?: string }>()
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    set: (name: string, value: string, options: { path?: string }) => jar.set(name, { value, path: options.path }),
    delete: ({ name }: { name: string }) => jar.delete(name),
  }),
}))

describe('sessions', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    vi.resetModules()
    jar.clear()
    process.env.FG_MEMBERS_SECRET = 'session-secret'
    process.env.FG_MEMBERS_ID_URL = 'https://id.example/{tenant}'
    delete process.env.FG_TENANT
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  const load = async () => {
    const session = await import('@fairgarden/members/lib/session')
    const { resolveSite } = await import('@fairgarden/members/lib/site')
    const site = (segment: string, host: string) =>
      resolveSite(segment, { host, 'x-forwarded-proto': 'https' })!
    return { ...session, site }
  }

  const person = { sub: 'person', email: 'p@example.com', emailVerified: true, name: null, idToken: 'token' }

  it("are their site's alone: one made on one site is none on another", async () => {
    const { site, startSession, currentSession } = await load()
    const here = site('path~one.test', 'preview.example')
    const there = site('path~other.test', 'preview.example')
    await startSession(here, person)
    // On a preview every tenant shares the origin: the cookie is scoped to the site's path…
    expect(jar.get('fg_members_session')?.path).toBe('/one.test')
    // …and, sent anyway, names the site it was made on.
    expect(await currentSession(there)).toBeUndefined()
    expect(await currentSession(here)).toMatchObject({ tenant: 'one.test', sub: 'person' })
  })

  it('finish a sign-in only on the site that started it', async () => {
    const { site, saveFlow, takeFlow } = await load()
    const flow = { verifier: 'v', state: 's', nonce: 'n', returnTo: '/' }
    await saveFlow(site('host~one.test', 'one.test'), flow)
    expect(await takeFlow(site('host~other.test', 'other.test'))).toBeUndefined()
    await saveFlow(site('host~one.test', 'one.test'), flow)
    expect(await takeFlow(site('host~one.test', 'one.test'))).toMatchObject({ tenant: 'one.test', state: 's' })
  })
})
