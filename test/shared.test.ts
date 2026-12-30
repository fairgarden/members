import { describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { listingFor, personFor } from '@fairgarden/members/lib/listing'
import { admitMember, applyToJoin, findApplication, findMember } from '@fairgarden/members/lib/members'
import { takePlace } from '@fairgarden/members/lib/organization'
import { organizations, roll } from '@fairgarden/members/lib/schema'
import { rememberSignIn } from '@fairgarden/members/lib/people'
import { hasShown, scopesFor, shownScopes, toldIn } from '@fairgarden/members/lib/shared'
import { useDatabase } from './helpers/database'
import { isTold, signsIn } from './helpers/signing-in'

const TENANT = 'one.test'
const NOW = ['openid', 'email', 'profile', 'email_shown', 'phone_shown']
const BEFORE = ['openid', 'email', 'profile']

describe('what somebody shares through the id service', () => {
  useDatabase()

  it('is asked for as far as the id service has it', () => {
    expect(scopesFor(NOW)).toEqual(NOW)
    for (const supported of [BEFORE, [], undefined]) expect(scopesFor(supported)).toEqual(BEFORE)
    expect(scopesFor(['phone_shown'])).toEqual([...BEFORE, 'phone_shown'])
    // In the request of its own, those and nothing of who they are.
    expect(shownScopes(NOW)).toEqual(['openid', 'email_shown', 'phone_shown'])
    expect([hasShown(NOW), hasShown(BEFORE), hasShown()]).toEqual([true, false, false])
  })

  /** Of an id service that has all of it, and was asked for it. */
  const ASKED = { asked: NOW, supported: ['sub', 'name', 'nickname', 'preferred_username', 'email', 'email_verified', 'email_shown', 'phone_number_shown'] }

  it('is what the claims say, and nothing where they do not', () => {
    const claims = { name: 'Ana Ruiz', nickname: 'Ana R.', preferred_username: 'ana-r', email: 'ana@example.com', email_verified: true, phone_number: '555', email_shown: 'ana@example.com', phone_number_shown: '+1 612 555 0142' }
    const all = { name: 'Ana Ruiz', nickname: 'Ana R.', username: 'ana-r', email: 'ana@example.com', shownEmail: 'ana@example.com', shownPhone: '+1 612 555 0142' }
    expect(toldIn(claims, ASKED)).toEqual(all)
    // An address to write to is not one to show.
    expect(toldIn({ ...claims, phone_number: '555', email_shown: null, phone_number_shown: 7 }, ASKED)).toEqual({ ...all, shownEmail: null, shownPhone: null })
    // Nor is one of nothing but blanks.
    expect(toldIn({ ...claims, nickname: '\u200B', email_shown: '  ', phone_number_shown: '\u2800\n' }, ASKED)).toEqual({ ...all, nickname: null, shownEmail: null, shownPhone: null })
    // One they have yet to prove is theirs is none, and that is not to say that they share none.
    for (const verified of [false, undefined, 'true']) expect(toldIn({ ...claims, email_verified: verified }, ASKED).email).toBe(false)
    // As the id service says it: that there is one to prove, and not which.
    expect(toldIn({ ...claims, email: null, email_verified: false }, ASKED).email).toBe(false)
    expect(toldIn({}, ASKED)).toEqual({ name: null, nickname: null, username: null, email: null, shownEmail: null, shownPhone: null })
  })

  it('is not said of what was not asked for, nor by an id service that has no such thing to say', () => {
    const nothing = { name: undefined, nickname: undefined, username: undefined, email: undefined, shownEmail: undefined, shownPhone: undefined }
    expect(toldIn({}, { asked: NOW, supported: [] })).toEqual(nothing)
    expect(toldIn({}, { asked: NOW })).toEqual(nothing)
    expect(toldIn({}, { ...ASKED, supported: ['sub', 'name', 'email'] })).toEqual({ ...nothing, name: null, email: null })
    // The request of its own, of a member who shows their number alone.
    expect(toldIn({ phone_number_shown: '555 0142' }, { ...ASKED, asked: shownScopes(NOW) })).toEqual({ ...nothing, shownEmail: null, shownPhone: '555 0142' })
    // What is there was said, whatever that service says of itself.
    expect(toldIn({ name: 'Ana Ruiz', email: 'ana@example.com', email_verified: true }, { asked: NOW })).toEqual({ ...nothing, name: 'Ana Ruiz', email: 'ana@example.com' })
  })

  it('is kept as they last shared it, and gone once they do not', async () => {
    await admitMember(TENANT, { sub: 'ana', email: 'ana@example.com', name: 'Ana Ruiz', status: 'active' })
    expect(await findMember(TENANT, 'ana')).toMatchObject({ nickname: null, shownEmail: null, shownPhone: null })
    const signIn = (claims: Record<string, unknown>, from = ASKED) => signsIn(TENANT, 'ana', toldIn({ name: 'Ana Ruiz', email: 'ana@example.com', email_verified: true, ...claims }, from))
    const all = { nickname: 'Ana R.', email_shown: 'ana@example.com', phone_number_shown: '555 0142' }
    expect(await signIn(all)).toMatchObject({ nickname: 'Ana R.', shownEmail: 'ana@example.com', shownPhone: '555 0142' })
    expect(await signIn({ ...all, phone_number_shown: '555 0199' })).toMatchObject({ shownPhone: '555 0199' })
    expect(await signIn({ nickname: 'Ana R.', phone_number_shown: '555 0199' })).toMatchObject({ nickname: 'Ana R.', shownEmail: null, shownPhone: '555 0199' })
    // An id service of another release says nothing of what it does not know of.
    expect(await signIn({}, { asked: BEFORE, supported: ['sub', 'name', 'email'] })).toMatchObject({ nickname: 'Ana R.', shownEmail: null, shownPhone: '555 0199' })
    expect(await signIn({})).toMatchObject({ nickname: null, shownPhone: null, email: 'ana@example.com', name: 'Ana Ruiz' })
  })

  it('is there at once for whoever joins from their own session, and not kept of whoever asks', async () => {
    const shared = { nickname: 'Bo', shownEmail: 'bo@example.com', shownPhone: '555 0142' }
    expect(await admitMember(TENANT, { sub: 'bo', email: 'bo@example.com', name: 'Bo Berg', status: 'active', ...shared })).toMatchObject(shared)
    await applyToJoin(TENANT, { sub: 'cy', email: 'cy@example.com', name: 'Cy' })
    await signsIn(TENANT, 'cy', { email: 'cy@example.com', name: 'Cy', ...shared })
    expect(JSON.stringify(await findApplication(TENANT, 'cy'))).not.toMatch(/555 0142|bo@/)

    // Somebody who was on the list of members as the organization was set up, and signs in with that address.
    const database = await db()
    await database.insert(organizations).values({ tenant: 'two.test', organizer: 'ada', setUpAt: new Date() })
    await database.insert(roll).values({ tenant: 'two.test', name: 'Bo', email: 'bo@example.com' })
    expect(await takePlace('two.test', { sub: 'bo', email: 'bo@example.com', emailVerified: true, name: 'Bo Berg', ...shared })).toMatchObject({ member: shared, hadPositions: false })
  })

  it('is on their page, the same for whoever looks, and nothing of it in the list', async () => {
    await signsIn(TENANT, 'bo', { email: 'bo@example.com', name: 'Bo Berg', nickname: 'Bo', shownEmail: 'shown@example.com', shownPhone: '555 0142' })
    const id = (await findMember(TENANT, 'bo'))!.id
    for (const confirms of [false, true]) {
      const looking = { sub: 'ana', confirms, seesList: true }
      expect(await personFor(TENANT, looking, id)).toMatchObject({ name: 'Bo', email: 'shown@example.com', phone: '555 0142' })
      expect(JSON.stringify(await listingFor(TENANT, looking, 'en'))).not.toMatch(/555 0142|@/)
    }
    // Whom they told it to no longer, whoever may let people in is not told of either.
    await isTold(TENANT, 'bo', { name: 'Bo Berg', nickname: null, email_shown: null, phone_number_shown: null })
    const person = await personFor(TENANT, { sub: 'ana', confirms: true, seesList: true }, id)
    expect(person).toMatchObject({ name: 'Bo Berg', email: null, phone: null })
    expect(JSON.stringify(person)).not.toContain('bo@example.com')
  })

  it('changes those two things alone, by the request of its own', async () => {
    await admitMember(TENANT, { sub: 'dee', email: 'dee@example.com', name: 'Dee Day', nickname: 'Dee', status: 'probationary' })
    const before = (await findMember(TENANT, 'dee'))!
    const shows = (claims: Record<string, unknown>, tenant = TENANT) => signsIn(tenant, 'dee', toldIn(claims, { ...ASKED, asked: shownScopes(NOW) }))
    expect(await shows({ email_shown: 'dee@example.com' })).toEqual({ ...before, shownEmail: 'dee@example.com', updatedAt: expect.any(Date) })
    expect(await shows({})).toEqual({ ...before, updatedAt: expect.any(Date) })
    // Of nobody else's, here or on another site.
    await shows({ email_shown: 'dee@example.com' }, 'two.test')
    expect(await findMember(TENANT, 'dee')).toMatchObject({ shownEmail: null })
  })

  it('is none of a member’s in their session, which has it from where it is kept', async () => {
    const told = { name: 'Dee Day', nickname: 'Dee', email: 'dee@example.com', shownPhone: '555 0142' } as const
    expect(await rememberSignIn(TENANT, { sub: 'dee', toldAt: Date.now() + 1000 }, told)).toMatchObject({ isMember: true, has: { nickname: 'Dee', email: 'dee@example.com', emailVerified: true, shownPhone: '555 0142' } })
    // What nobody told of them is as their row has it.
    expect(await rememberSignIn(TENANT, { sub: 'dee', toldAt: Date.now() + 2000 }, {})).toMatchObject({ isMember: true, has: { shownPhone: '555 0142' } })
    expect(await rememberSignIn(TENANT, { sub: 'nobody-here', toldAt: Date.now() }, told)).toMatchObject({ isMember: false, has: { name: 'Dee Day' } })
  })
})
