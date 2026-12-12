import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

/** The cookies a browser would send back, and what was set on them. */
const jar = new Map<string, { value: string; path?: string; domain?: string }>()
vi.mock('next/headers', () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    set: (name: string, value: string, { path, domain }: { path?: string; domain?: string }) =>
      jar.set(name, { value, path, domain }),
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

  it('keep an address they have not verified as none, and one they did not share as missing', async () => {
    const { site, startSession, currentSession } = await load()
    const here = site('host~one.test', 'one.test')
    await startSession(here, { ...person, email: null, emailVerified: false })
    expect(await currentSession(here)).toMatchObject({ email: null, emailVerified: false })
    const { email: _declined, ...rest } = person
    await startSession(here, rest)
    expect(await currentSession(here)).not.toHaveProperty('email')
  })
})

describe('how to address someone, once they sign in', () => {
  const load = async () => {
    vi.resetModules()
    jar.clear()
    process.env.FG_MEMBERS_SECRET = 'session-secret'
    process.env.FG_MEMBERS_ID_URL = 'https://id.example/{tenant}'
    const { rememberPerson } = await import('@fairgarden/members/lib/remember')
    return async (given: Parameters<typeof rememberPerson>[1]) => rememberPerson(await membersSite(), given)
  }
  const membersSite = async () => {
    const { resolveSite } = await import('@fairgarden/members/lib/site')
    return resolveSite('host~members.example.org', { host: 'members.example.org', 'x-forwarded-proto': 'https' })!
  }

  it('is kept for the whole site, where the browser did not have it', async () => {
    const remember = await load()
    expect(await remember({ locale: 'ht', gender: 'female' })).toBe('ht')
    expect(jar.get('locale')).toMatchObject({ value: 'ht', domain: 'example.org', path: '/' })
    expect(jar.get('gender')).toMatchObject({ value: 'female', domain: 'example.org' })
  })

  it('leaves a language the browser shows, and brings their gender up to date', async () => {
    const remember = await load()
    jar.set('locale', { value: 'bn' })
    jar.set('gender', { value: 'male' })
    expect(await remember({ locale: 'pl', gender: 'their own words' })).toBe('bn')
    expect(jar.get('locale')).toEqual({ value: 'bn' })
    expect(jar.get('gender')).toMatchObject({ value: 'other' })
  })

  it('forgets a gender they keep to themselves now, and not one they only did not share here', async () => {
    const remember = await load()
    jar.set('gender', { value: 'male', domain: 'example.org' })
    await remember({ gender: undefined })
    expect(jar.get('gender')?.value).toBe('male')
    await remember({ gender: null })
    expect(jar.get('gender')?.value).toBe('')
  })

  it('leaves the gender to the id service at sign-out where they share cookies, which asks first', async () => {
    const signOutFrom = async (issuer: string) => {
      await load()
      process.env.FG_MEMBERS_ID_URL = issuer
      const { forgetGender } = await import('@fairgarden/members/lib/remember')
      const site = await membersSite()
      jar.set('gender', { value: 'female', domain: 'example.org' })
      await forgetGender(site)
      return jar.get('gender')?.value
    }
    // The same host, and another under the same domain.
    expect(await signOutFrom('https://members.example.org/id')).toBe('female')
    expect(await signOutFrom('https://id.example.org')).toBe('female')
    // Another site: nobody else will forget it here.
    expect(await signOutFrom('https://id.example.net')).toBe('')
    // Two sites of their own, however alike they look.
    expect(await signOutFrom('https://example-id.vercel.app')).toBe('')
  })

  it('writes nothing they did not share, nor a language there is not', async () => {
    const remember = await load()
    expect(await remember({ locale: 'tlh' })).toBeUndefined()
    expect([...jar.keys()]).toEqual([])
  })
})
