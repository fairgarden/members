import http from 'node:http'
import type { AddressInfo } from 'node:net'
import { inspect } from 'node:util'
import { and, eq } from 'drizzle-orm'
import { createLocalJWKSet, jwtVerify } from 'jose'
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { newerClaims } from '@fairgarden/policy/signals'
import { useDatabase } from './helpers/database'

const HOST = 'one.test'

/**
 * The id service hears of whoever starts to join, and of nobody else: what is
 * sent, when, and what is kept of the answer. What it does with it is its own
 * to test.
 */
describe('telling the id service who is joining', () => {
  useDatabase()

  let issuer = ''
  /** What it is: as it should be, one from before there were usernames, or one that answers with an error. */
  let is: 'well' | 'old' | 'failing' | 'away' = 'well'
  let answers: string | null = 'ana-ruiz'
  const told: { subject: string; token: string; body: Record<string, unknown> }[] = []
  const server = http.createServer((req, res) => {
    if (is === 'away') return void req.socket.destroy()
    res.setHeader('content-type', 'application/json')
    if (req.url?.includes('.well-known')) {
      const at = (where: string) => `${issuer}/${where}`
      res.end(JSON.stringify({ issuer, authorization_endpoint: at('auth'), token_endpoint: at('token'), pushed_authorization_request_endpoint: at('par'), jwks_uri: at('jwks'), scopes_supported: ['openid'], claims_supported: ['sub', ...(is === 'old' ? [] : ['preferred_username'])] }))
      return
    }
    let sent = ''
    req.on('data', (part) => (sent += part))
    req.on('end', () => {
      const body = JSON.parse(sent)
      told.push({ subject: body.spec.subject, token: String(req.headers.authorization).replace('Bearer ', ''), body })
      res.statusCode = is === 'failing' ? 500 : 201
      res.end(JSON.stringify(is === 'failing' ? { kind: 'Status', status: 'Failure', message: 'Not now' } : { kind: 'Username', status: { username: answers } }))
    })
  })
  beforeAll(async () => {
    await new Promise<void>((resolve) => server.listen(0, resolve))
    issuer = `http://localhost:${(server.address() as AddressInfo).port}`
  })
  afterAll(() => {
    server.closeAllConnections()
    server.close()
  })

  const load = async () => {
    vi.resetModules()
    Object.assign(process.env, { FG_MEMBERS_SECRET: 'a-test-secret', FG_MEMBERS_ID_URL: issuer })
    const [{ tellOfJoining }, { resolveSite }, members, schema, { db }, keys, tags, people] = await Promise.all([
      import('@fairgarden/members/lib/joining'),
      import('@fairgarden/members/lib/site'),
      import('@fairgarden/members/lib/members'),
      import('@fairgarden/members/lib/schema'),
      import('@fairgarden/members/lib/db'),
      import('@fairgarden/members/lib/client-keys'),
      import('@fairgarden/members/lib/usernames'),
      import('@fairgarden/members/lib/people'),
    ])
    const site = resolveSite(`host~${HOST}`, new Headers({ host: HOST }))!
    return { tell: (sub = 'ana') => tellOfJoining(site, sub), site, members, schema, database: await db(), keys, tags, people }
  }
  let app: Awaited<ReturnType<typeof load>>
  beforeEach(async () => {
    is = 'well'
    answers = 'ana-ruiz'
    told.length = 0
    vi.spyOn(console, 'error').mockImplementation(() => undefined)
    app = await load()
    for (const table of [app.schema.members, app.schema.applications]) await app.database.delete(table)
    return () => vi.restoreAllMocks()
  })
  const ANA = { sub: 'ana', email: 'ana@example.com', name: 'Ana Ruiz' }
  const toldAt = async (of: 'members' | 'applications') => {
    const table = app.schema[of]
    const [row] = await app.database.select({ at: table.toldIdAt }).from(table).where(and(eq(table.tenant, HOST), eq(table.sub, 'ana')))
    return row?.at
  }

  it('is once, of a member, in what the two agreed on, and keeps the username it answers', async () => {
    await app.members.admitMember(HOST, { ...ANA, status: 'active' })
    expect(await toldAt('members')).toBeNull()
    await app.tell()
    await app.tell()
    expect(told).toHaveLength(1)
    const [{ token, body }] = told
    expect(body).toEqual({ apiVersion: 'id.fairgarden.org/v1alpha1', kind: 'Username', spec: { subject: 'ana' } })
    const keys = await app.keys.publishedKeys(HOST)
    const { payload, protectedHeader } = await jwtVerify(token, createLocalJWKSet({ keys }), { issuer: 'members', audience: issuer, subject: 'ana', typ: 'fg-username+jwt' })
    expect(protectedHeader.alg).toBe('ES256')
    expect(payload.exp! - payload.iat!).toBe(60)
    expect(payload.jti).toMatch(/^[0-9a-f-]{36}$/)
    expect(await toldAt('members')).toBeInstanceOf(Date)
    expect((await app.members.findMember(HOST, 'ana'))?.username).toBe('ana-ruiz')
    expect((await app.tags.whoGoesBy(HOST, 'Ana Ruiz'))?.sub).toBe('ana')
  })

  it('is of whoever asks to join, and once more as they become a member', async () => {
    await app.members.applyToJoin(HOST, ANA)
    await app.tell()
    await app.tell()
    expect(told).toHaveLength(1)
    expect(await toldAt('applications')).toBeInstanceOf(Date)
    // What it answered had nowhere to be, so the member has it by being told of again.
    await app.members.admitMember(HOST, { ...ANA, status: 'active' }, { asked: true })
    expect((await app.members.findMember(HOST, 'ana'))?.username).toBeNull()
    await app.tell()
    expect(told).toHaveLength(2)
    expect((await app.members.findMember(HOST, 'ana'))?.username).toBe('ana-ruiz')
  })

  it('leads to them by what it answered, and says no name by it that is from before that', async () => {
    const event = (at: number, claims: Record<string, string | null>) => app.people.changeClaims(HOST, { sub: 'ola', at: new Date(at), newerThan: (known) => newerClaims(claims, new Date(at), known) })
    const row = async () => (await app.members.findMember(HOST, 'ola'))!
    await app.members.admitMember(HOST, { sub: 'ola', email: 'ola@example.com', name: 'Old Legal', status: 'active' })
    await event(Date.now() - 2000, { name: null, nickname: null, preferred_username: null })
    answers = 'new-legal'
    await app.tell('ola')
    expect(told).toHaveLength(1)
    // The list still has the last name there was, and nobody else is told it.
    expect(await row()).toMatchObject({ name: 'Old Legal', username: null })
    expect((await app.tags.whoGoesBy(HOST, 'new-legal'))?.sub).toBe('ola')
    await event(Date.now() + 1000, { name: 'New Legal', nickname: null, preferred_username: 'new-legal' })
    expect(await row()).toMatchObject({ name: 'New Legal', username: 'new-legal' })
  })

  it('is never of somebody who only signed in, nor of one who has yet to hand in what they answered', async () => {
    await app.tell()
    await app.database.insert(app.schema.answers).values({ tenant: HOST, sub: 'ana', answers: [] })
    await app.tell()
    expect(told).toEqual([])
  })

  it('is not of one who took it back, or was turned down before it heard', async () => {
    await app.members.applyToJoin(HOST, ANA)
    await app.members.declineApplication(HOST, 'ana')
    await app.tell()
    await app.members.withdrawApplication(HOST, 'ana')
    await app.tell()
    expect(told).toEqual([])
  })

  it('is again after it was away, a minute later, and nobody hears of it going wrong', async () => {
    await app.members.admitMember(HOST, { ...ANA, status: 'active' })
    const now = vi.spyOn(Date, 'now')
    const from = Date.now()
    for (const how of ['away', 'failing'] as const) {
      is = how
      app = await load()
      await expect(app.tell()).resolves.toBeUndefined()
      expect(await toldAt('members')).toBeNull()
      const asked = told.length
      is = 'well'
      now.mockReturnValue(from + 59_000)
      await app.tell()
      expect(told).toHaveLength(asked)
      now.mockRestore()
      vi.spyOn(Date, 'now').mockReturnValue(from + 61_000)
      await app.tell()
      expect(told).toHaveLength(asked + 1)
      expect(await toldAt('members')).toBeInstanceOf(Date)
      vi.mocked(Date.now).mockRestore()
      await app.database.update(app.schema.members).set({ toldIdAt: null })
    }
    expect(console.error).toHaveBeenCalledTimes(2)
    // Whose it was is nobody's to read in a log.
    expect(inspect(vi.mocked(console.error).mock.calls, { depth: 9 })).not.toMatch(/\bana\b/i)
  })

  it('waits for one that knows of usernames', async () => {
    is = 'old'
    await app.members.admitMember(HOST, { ...ANA, status: 'active' })
    await app.tell()
    expect(told).toEqual([])
    expect(await toldAt('members')).toBeNull()
  })

  it('is once more of a member of whom it says at a sign-in that there is none', async () => {
    await app.members.admitMember(HOST, { ...ANA, status: 'active' })
    answers = null
    await app.tell()
    expect((await app.members.findMember(HOST, 'ana'))?.username).toBeNull()
    await app.people.rememberSignIn(HOST, { sub: 'ana', toldAt: Date.now() + 1000 }, { name: 'Ana Ruiz', username: null })
    answers = 'ana-ruiz'
    await app.tell()
    expect(told).toHaveLength(2)
    await app.people.rememberSignIn(HOST, { sub: 'ana', toldAt: Date.now() + 2000 }, { name: 'Ana Ruiz', username: 'ana-ruiz' })
    await app.tell()
    expect(told).toHaveLength(2)
  })
})
