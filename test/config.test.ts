import { createHash } from 'node:crypto'
import { EncryptJWT, jwtDecrypt } from 'jose'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

describe('getConfig', () => {
  const saved = { ...process.env }
  beforeEach(() => {
    vi.resetModules()
    for (const key of Object.keys(process.env)) {
      if (key.startsWith('FG_') || key.startsWith('VERCEL') || key.startsWith('MONOLITH_')) delete process.env[key]
    }
  })
  afterEach(() => {
    process.env = { ...saved }
  })

  const load = async () => (await import('@fairgarden/members/lib/config')).getConfig()

  const site = async (segment: string, headers: Record<string, string> = {}) =>
    (await import('@fairgarden/members/lib/site')).resolveSite(segment, new Headers(headers))
  const MONOLITH = {
    MONOLITH_MOUNTS: JSON.stringify({ '@fairgarden/id': '/id', '@fairgarden/members': '/members' }),
    MONOLITH_APPS: JSON.stringify({
      '@fairgarden/id': { mount: '/id', tenant: true },
      '@fairgarden/members': { mount: '/members', tenant: true },
    }),
  }

  it('works out signing in with the id service mounted beside it, for one tenant', async () => {
    process.env.FG_TENANT = 'example.com'
    process.env.FG_ID_URL = 'https://example.com'
    process.env.FG_MEMBERS_URL = 'https://example.com'
    process.env.FG_MEMBERS_SECRET = 'session'
    Object.assign(process.env, MONOLITH)
    expect(await site('host~example.com', { host: 'example.com' })).toMatchObject({
      single: true,
      url: 'https://example.com/members',
      basePath: '/members',
      issuer: 'https://example.com/id',
    })
    // Nothing the two apps have to agree on but who members is.
    expect((await load()).clientId).toBe('members')
  })

  it('does not go on without the rules it was told to go by before there were documents', async () => {
    Object.assign(process.env, { FG_MEMBERS_SECRET: 'session', FG_MEMBERS_POLICY_PACKAGE: 'garden/members' })
    await expect(load()).rejects.toThrow(/FG_MEMBERS_POLICY_PACKAGE is no longer read/)
  })

  it('is at its own domain, whatever port or scheme a request says it came to', async () => {
    process.env.FG_MEMBERS_SECRET = 'session'
    Object.assign(process.env, MONOLITH)
    // The same for whoever asks, as what is signed says it: nobody else's word for it.
    expect(await site('host~acme.org', { host: 'acme.org:1234', 'x-forwarded-proto': 'http' })).toMatchObject({ base: 'https://acme.org' })
    process.env.FG_MEMBERS_URL = 'http://garden.lan:8080'
    expect(await site('host~acme.org', { host: 'acme.org:1234', 'x-forwarded-proto': 'https' })).toMatchObject({ base: 'http://acme.org:8080' })
    expect(await site('host~acme.localhost', { host: 'acme.localhost:3000', 'x-forwarded-proto': 'http' })).toMatchObject({ base: 'http://acme.localhost:3000' })
  })

  it("signs in on each tenant's own domain with id there, and on a preview with id under the tenant", async () => {
    process.env.FG_MEMBERS_SECRET = 'session'
    Object.assign(process.env, MONOLITH)
    expect(await site('host~acme.org', { host: 'acme.org', 'x-forwarded-proto': 'https' })).toMatchObject({
      tenant: 'acme.org',
      single: false,
      url: 'https://acme.org/members',
      issuer: 'https://acme.org/id',
    })
    expect(await site('path~acme.org', { host: 'localhost:3000', 'x-forwarded-proto': 'http' })).toMatchObject({
      inPath: true,
      url: 'http://localhost:3000/members/acme.org',
      basePath: '/members/acme.org',
      issuer: 'http://localhost:3000/id/acme.org',
    })
  })

  it('follows a Vercel deployment to its own domain, id and all', async () => {
    process.env.FG_TENANT = 'example.com'
    process.env.VERCEL_ENV = 'preview'
    process.env.VERCEL_URL = 'core-abc123.vercel.app'
    process.env.FG_MEMBERS_SECRET = 'session'
    Object.assign(process.env, MONOLITH)
    expect(await site('host~example.com', { host: 'core-git-x.vercel.app' })).toMatchObject({
      url: 'https://core-abc123.vercel.app/members',
      issuer: 'https://core-abc123.vercel.app/id',
    })
  })

  it("takes each tenant's id service from FG_MEMBERS_ID_URL, with {tenant} for its hostname", async () => {
    process.env.FG_MEMBERS_SECRET = 'session'
    process.env.FG_MEMBERS_ID_URL = 'http://localhost:3010/{tenant}'
    expect((await site('path~acme.org', { host: 'localhost:3020', 'x-forwarded-proto': 'http' }))?.issuer).toBe(
      'http://localhost:3010/acme.org'
    )
  })

  it('will not guess where the id service is when deployed without it', async () => {
    process.env.FG_MEMBERS_URL = 'https://members.example.com'
    process.env.FG_MEMBERS_SECRET = 'session'
    await expect(site('host~members.example.com', { host: 'members.example.com' })).rejects.toThrow(
      /Set FG_MEMBERS_ID_URL/
    )
  })

  it('has a tenant in the path at its own address alone, and not at one that whoever asks made up', async () => {
    process.env.FG_MEMBERS_SECRET = 'session'
    Object.assign(process.env, MONOLITH)
    // Its rewrites put one there for every host of Vercel's, and anybody can have one of those.
    const made = { host: 'evil.vercel.app', 'x-forwarded-proto': 'https' }
    expect(await site('path~acme.org', made)).toBeUndefined()
    vi.resetModules()
    process.env.FG_MEMBERS_URL = 'https://apps.example.com'
    expect(await site('path~acme.org', made)).toBeUndefined()
    expect(await site('path~acme.org', { host: 'apps.example.com' })).toMatchObject({ tenant: 'acme.org', base: 'https://apps.example.com' })
    // There, nothing else gets as far as this.
    vi.resetModules()
    delete process.env.FG_MEMBERS_URL
    process.env.VERCEL_ENV = 'production'
    expect(await site('path~acme.org', { host: 'garden.vercel.app' })).toMatchObject({ tenant: 'acme.org', base: 'https://garden.vercel.app' })
  })

  it('refuses a segment the rewrites did not write, and any tenant but the one it serves', async () => {
    process.env.FG_MEMBERS_SECRET = 'session'
    process.env.FG_MEMBERS_ID_URL = 'https://id.example.com'
    expect(await site('acme.org', { host: 'acme.org' })).toBeUndefined()
    vi.resetModules()
    process.env.FG_TENANT = 'example.com'
    expect(await site('host~acme.org', { host: 'acme.org' })).toBeUndefined()
  })

  it('reads its secret from its slots once rotated', async () => {
    process.env.FG_MEMBERS_URL = 'https://example.com'
    Object.assign(process.env, MONOLITH)
    process.env.FG_MEMBERS_SECRET_A = 'session-before'
    process.env.FG_MEMBERS_SECRET_B = 'session-now'
    process.env.FG_MEMBERS_ROTATION = 'B'
    const config = await load()
    expect(config.sessionKeys).toHaveLength(2)
    expect(Buffer.from(config.sessionKeys[0])).toEqual(createHash('sha256').update('session-now').digest())
    expect(config.secrets).toEqual({ current: 'session-now', retired: ['session-before'], upcoming: [] })
  })

  it('seals sessions with the newest secret, and opens what an older one sealed', async () => {
    process.env.FG_MEMBERS_URL = 'https://members.example.com'
    process.env.FG_MEMBERS_ID_URL = 'https://id.example.com'
    process.env.FG_MEMBERS_SECRET = 'newest older'
    const { sessionKeys } = await load()
    expect(sessionKeys).toHaveLength(2)
    expect(Buffer.from(sessionKeys[0])).toEqual(createHash('sha256').update('newest').digest())

    // a cookie sealed before the rotation, with what is now the older key
    const before = await new EncryptJWT({ sub: 'someone' })
      .setProtectedHeader({ alg: 'dir', enc: 'A256GCM' })
      .encrypt(sessionKeys[1])
    const opened = await Promise.any(sessionKeys.map((key) => jwtDecrypt(before, key)))
    expect(opened.payload.sub).toBe('someone')
  })
})
