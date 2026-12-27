import { describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { listingFor, personFor } from '@fairgarden/members/lib/listing'
import { admitMember, applyToJoin, findApplication, findMember, keepShown, refreshMember } from '@fairgarden/members/lib/members'
import { takePlace } from '@fairgarden/members/lib/organization'
import { organizations, roll } from '@fairgarden/members/lib/schema'
import { hasShown, scopesFor, sharedIn, shownScopes } from '@fairgarden/members/lib/shared'
import { useDatabase } from './helpers/database'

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

  it('is what the claims say, and nothing where they do not', () => {
    const claims = { nickname: 'Ana R.', email: 'ana@example.com', phone_number: '555', email_shown: 'ana@example.com', phone_number_shown: '+1 612 555 0142' }
    expect(sharedIn(claims, NOW)).toEqual({ nickname: 'Ana R.', shownEmail: 'ana@example.com', shownPhone: '+1 612 555 0142' })
    // An address to write to is not one to show.
    expect(sharedIn({ email: 'ana@example.com', phone_number: '555', email_shown: null, phone_number_shown: 7 }, NOW)).toEqual({ nickname: null, shownEmail: null, shownPhone: null })
    // Nor is one of nothing but blanks.
    expect(sharedIn({ nickname: '\u200B', email_shown: '  ', phone_number_shown: '\u2800\n' }, NOW)).toEqual({ nickname: null, shownEmail: null, shownPhone: null })
    // One from before knows of no nickname, which is not to say that there is none.
    expect(sharedIn({ email: 'ana@example.com' }, BEFORE)).toEqual({ nickname: undefined, shownEmail: null, shownPhone: null })
  })

  it('is kept as they last shared it, and gone once they do not', async () => {
    await admitMember(TENANT, { sub: 'ana', email: 'ana@example.com', name: 'Ana Ruiz', status: 'active' })
    expect(await findMember(TENANT, 'ana')).toMatchObject({ nickname: null, shownEmail: null, shownPhone: null })
    const signIn = (claims: Record<string, unknown>, supported = NOW) => refreshMember(TENANT, 'ana', { email: 'ana@example.com', name: 'Ana Ruiz', ...sharedIn(claims, supported) })
    const all = { nickname: 'Ana R.', email_shown: 'ana@example.com', phone_number_shown: '555 0142' }
    expect(await signIn(all)).toMatchObject({ nickname: 'Ana R.', shownEmail: 'ana@example.com', shownPhone: '555 0142' })
    expect(await signIn({ ...all, phone_number_shown: '555 0199' })).toMatchObject({ shownPhone: '555 0199' })
    expect(await signIn({ nickname: 'Ana R.', phone_number_shown: '555 0199' })).toMatchObject({ nickname: 'Ana R.', shownEmail: null, shownPhone: '555 0199' })
    // Through an id service of the release before, a nickname from here stays as it was, and nothing is shown.
    expect(await signIn({}, BEFORE)).toMatchObject({ nickname: 'Ana R.', shownEmail: null, shownPhone: null })
    expect(await signIn({})).toMatchObject({ nickname: null, email: 'ana@example.com', name: 'Ana Ruiz' })
  })

  it('is there at once for whoever joins from their own session, and not kept of whoever asks', async () => {
    const shared = { nickname: 'Bo', shownEmail: 'bo@example.com', shownPhone: '555' }
    expect(await admitMember(TENANT, { sub: 'bo', email: 'bo@example.com', name: 'Bo Berg', status: 'active', ...shared })).toMatchObject(shared)
    await applyToJoin(TENANT, { sub: 'cy', email: 'cy@example.com', name: 'Cy' })
    await refreshMember(TENANT, 'cy', { email: 'cy@example.com', name: 'Cy', ...shared })
    expect(JSON.stringify(await findApplication(TENANT, 'cy'))).not.toMatch(/555 0142|bo@/)

    // Somebody who was on the list of members as the organization was set up, and signs in with that address.
    const database = await db()
    await database.insert(organizations).values({ tenant: 'two.test', organizer: 'ada', setUpAt: new Date() })
    await database.insert(roll).values({ tenant: 'two.test', name: 'Bo', email: 'bo@example.com' })
    expect(await takePlace('two.test', { sub: 'bo', email: 'bo@example.com', emailVerified: true, name: 'Bo Berg', ...shared })).toMatchObject(shared)
  })

  it('is on their page, the same for whoever looks, and nothing of it in the list', async () => {
    await refreshMember(TENANT, 'bo', { email: 'bo@example.com', name: 'Bo Berg', nickname: 'Bo', shownEmail: 'shown@example.com', shownPhone: '555 0142' })
    const id = (await findMember(TENANT, 'bo'))!.id
    for (const confirms of [false, true]) {
      const looking = { sub: 'ana', confirms, seesList: true }
      expect(await personFor(TENANT, looking, id)).toMatchObject({ name: 'Bo', email: 'shown@example.com', phone: '555 0142' })
      expect(JSON.stringify(await listingFor(TENANT, looking, 'en'))).not.toMatch(/555 0142|@/)
    }
    // Whom they told it to no longer, whoever may let people in is not told of either.
    await refreshMember(TENANT, 'bo', { email: 'bo@example.com', name: 'Bo Berg', nickname: null })
    const person = await personFor(TENANT, { sub: 'ana', confirms: true, seesList: true }, id)
    expect(person).toMatchObject({ name: 'Bo Berg', email: null, phone: null })
    expect(JSON.stringify(person)).not.toContain('bo@example.com')
  })

  it('changes those two things alone, by the request of its own', async () => {
    await admitMember(TENANT, { sub: 'dee', email: 'dee@example.com', name: 'Dee Day', nickname: 'Dee', status: 'probationary' })
    const before = (await findMember(TENANT, 'dee'))!
    await keepShown(TENANT, 'dee', { shownEmail: 'dee@example.com', shownPhone: null })
    expect(await findMember(TENANT, 'dee')).toEqual({ ...before, shownEmail: 'dee@example.com', updatedAt: expect.any(Date) })
    await keepShown(TENANT, 'dee', {})
    expect(await findMember(TENANT, 'dee')).toEqual({ ...before, updatedAt: expect.any(Date) })
    // Of nobody else's, here or on another site.
    await keepShown('two.test', 'dee', { shownEmail: 'dee@example.com' })
    expect(await findMember(TENANT, 'dee')).toMatchObject({ shownEmail: null })
  })
})
