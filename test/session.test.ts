import { randomUUID } from 'node:crypto'
import { EncryptJWT } from 'jose'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { useDatabase } from './helpers/database'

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
  // Whether one is over is asked each time.
  useDatabase()
  let saved: NodeJS.ProcessEnv
  beforeAll(() => {
    saved = { ...process.env }
  })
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

  const AS = { isMember: false }

  it("are their site's alone: one made on one site is none on another", async () => {
    const { site, startSession, currentSession } = await load()
    const here = site('path~one.test', 'preview.example')
    const there = site('path~other.test', 'preview.example')
    await startSession(here, person, AS)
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

  /** Somebody with the longest of everything that the id service allows, and the ID token that says it all again. */
  const longest = (letter: string) => {
    const [name, nickname] = [letter.repeat(200), letter.repeat(200)]
    const email = `${'a'.repeat(188)}@example.com`
    const claims = { sub: randomUUID(), iss: `https://${'i'.repeat(60)}.example/id`, aud: 'members', nonce: 'n'.repeat(43), at_hash: 'h'.repeat(22), iat: 1, exp: 2, auth_time: 1, acr: '1', name, nickname, email, email_verified: true, email_shown: email, phone_number_shown: '+16125550142', locale: 'bn', gender: 'other', pronouns: 'they' }
    const part = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url')
    const idToken = `${part({ alg: 'ES256', kid: 'k'.repeat(43) })}.${part(claims)}.${'s'.repeat(86)}`
    return { sub: claims.sub, email, emailVerified: true, name, nickname, shownEmail: email, shownPhone: '+16125550142', idToken }
  }

  it('fit in a cookie, however long somebody’s name is and in whichever letters', async () => {
    const { site, startSession, currentSession } = await load()
    const here = site('host~one.test', 'one.test')
    for (const letter of ['a', 'é', 'ক', '王', '"', '\u0001']) {
      for (const isMember of [true, false]) {
        const { idToken, ...they } = longest(letter)
        await startSession(here, { ...they, idToken }, { isMember })
        const { value } = jar.get('fg_members_session')!
        // With its name, and what is said beside it.
        expect(value.length + 'fg_members_session='.length + 200, `${letter} ${isMember}`).toBeLessThanOrEqual(4096)
        const session = (await currentSession(here))!
        expect(session).toMatchObject({ sub: they.sub, email: they.email, emailVerified: true })
        // What joining would keep of them is only left out where nothing else is any help: no letter anybody has is as long as that.
        if (!isMember && letter !== '\u0001') expect(session).toMatchObject({ name: they.name, nickname: they.nickname, shownEmail: they.shownEmail, shownPhone: they.shownPhone })
        // A member's row has it.
        if (isMember) for (const kept of ['nickname', 'shownEmail', 'shownPhone'] as const) expect(session[kept]).toBeUndefined()
      }
    }
    // Most have it all.
    await startSession(here, { ...person, nickname: 'Pat', shownEmail: null, shownPhone: null }, { isMember: false })
    expect(await currentSession(here)).toMatchObject({ nickname: 'Pat', idToken: 'token' })
  })

  it('keep an address they have not verified as none, and one they did not share as missing', async () => {
    const { site, startSession, currentSession } = await load()
    const here = site('host~one.test', 'one.test')
    await startSession(here, { ...person, email: null, emailVerified: false }, AS)
    expect(await currentSession(here)).toMatchObject({ email: null, emailVerified: false })
    const { email: _declined, ...rest } = person
    await startSession(here, rest, AS)
    expect(await currentSession(here)).not.toHaveProperty('email')
  })

  it('are what they are sealed as, and nothing under the name of another', async () => {
    const { site, startSession, currentSession, saveFlow, takeFlow, saveWanted, wantedPage } = await load()
    const here = site('host~one.test', 'one.test')
    const NAMES = ['fg_members_session', 'fg_members_flow', 'fg_members_wanted'] as const
    await startSession(here, person, AS)
    await saveFlow(here, { verifier: 'v', state: 's', nonce: 'n', returnTo: '/' })
    await saveWanted(here, '/list')
    const sealed = new Map(NAMES.map((name) => [name, jar.get(name)!]))
    const read = async () => [(await currentSession(here))?.sub, (await takeFlow(here))?.state, await wantedPage(here)]
    expect(await read()).toEqual(['person', 's', '/list'])
    for (const under of NAMES) {
      jar.clear()
      // Each of the others, under this name.
      for (const other of NAMES.filter((name) => name !== under)) {
        jar.set(under, sealed.get(other)!)
        expect(await read(), `${other} as ${under}`).toEqual([undefined, undefined, undefined])
      }
    }
  })

  it('go on where they are from the release before, which sealed nothing of what they are', async () => {
    const { site, currentSession, takeFlow } = await load()
    const { getConfig } = await import('@fairgarden/members/lib/config')
    const here = site('host~one.test', 'one.test')
    const old = async (name: string, typ: string | undefined, payload: Record<string, unknown>) => {
      const header = { alg: 'dir', enc: 'A256GCM', ...(typ ? { typ } : {}) }
      jar.set(name, { value: await new EncryptJWT({ tenant: 'one.test', ...payload }).setProtectedHeader(header).setIssuedAt().setExpirationTime('1h').encrypt(getConfig().sessionKeys[0]) })
    }
    const flow = { verifier: 'v', state: 's', nonce: 'n', returnTo: '/' }
    await old('fg_members_session', undefined, person)
    await old('fg_members_flow', undefined, flow)
    expect([(await currentSession(here))?.sub, (await takeFlow(here))?.state]).toEqual(['person', 's'])
    // Neither is the other all the same; nor is one of another app that has the same secret.
    await old('fg_members_session', undefined, { ...flow, sub: 'person' })
    await old('fg_members_flow', undefined, person)
    expect([await currentSession(here), await takeFlow(here)]).toEqual([undefined, undefined])
    await old('fg_members_session', 'fg-procedure-session', person)
    expect(await currentSession(here)).toBeUndefined()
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
