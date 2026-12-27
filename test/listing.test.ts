import { and, eq } from 'drizzle-orm'
import { beforeAll, describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { listingFor, PEOPLE_A_PAGE, personFor } from '@fairgarden/members/lib/listing'
import { admitMember, findMember, updateProfile } from '@fairgarden/members/lib/members'
import { members } from '@fairgarden/members/lib/schema'
import { useDatabase } from './helpers/database'

const TENANT = 'one.test'
const ANA = { sub: 'sub-ana', confirms: false, seesList: true }
const OFFICER = { sub: 'sub-officer', confirms: true, seesList: true }

describe('the member list', () => {
  useDatabase()

  const add = async (sub: string, name: string | null, set: Partial<typeof members.$inferInsert> = {}, tenant = TENANT) => {
    await admitMember(tenant, { sub, email: `${sub}@example.com`, name, status: 'active' })
    if (Object.keys(set).length > 0) await (await db()).update(members).set(set).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
  }
  const names = async (looking: typeof ANA, locale = 'en') => (await listingFor(TENANT, looking, locale)).people.map(({ name }) => name)
  const idOf = async (sub: string) => (await findMember(TENANT, sub))!.id

  beforeAll(async () => {
    await add('sub-ana', 'Ana Ruiz')
    await add('sub-officer', 'Zed Officer', { roles: ['officer'] })
    await add('sub-new', 'Østen Berg', { status: 'probationary', nickname: 'Oz', skills: ['Carpentry'] })
    await add('sub-nobody', null)
    await add('sub-blank', '  ')
    await add('sub-open', 'Open Oona', { roles: ['Treasurer'], showsRoles: true, showsSince: true, shownEmail: 'open@example.com', shownPhone: '555' })
    await add('sub-lapsed', 'Lapsed Lee', { status: 'lapsed' })
    await add('sub-suspended', 'Suspended Sam', { status: 'suspended' })
    await add('sub-ana', 'Somebody Elsewhere', {}, 'other.test')
  })

  it('has everybody in good standing, for a member, by the name they go by', async () => {
    expect(await names(ANA)).toEqual(['Ana Ruiz', 'Open Oona', 'Oz', 'Zed Officer', null, null])
    const { onHold, all, last } = await listingFor(TENANT, ANA, 'en')
    expect({ onHold, all, last }).toEqual({ onHold: [], all: 6, last: 1 })
  })

  it('says no more of anybody than their name, and what they told or show', async () => {
    const { people } = await listingFor(TENANT, ANA, 'en')
    const only = { id: expect.any(String), username: null, skills: [], roles: [], joinedAt: null, status: null }
    expect(people.slice(0, 4)).toEqual([
      { ...only, name: 'Ana Ruiz', isYou: true },
      { ...only, name: 'Open Oona', isYou: false, roles: ['Treasurer'], joinedAt: expect.any(Date) },
      { ...only, name: 'Oz', isYou: false, skills: ['Carpentry'] },
      { ...only, name: 'Zed Officer', isYou: false },
    ])
  })

  it('has everything for whoever may let people in, and those on hold apart', async () => {
    const { people, onHold } = await listingFor(TENANT, OFFICER, 'en')
    expect(people.map(({ name, roles, status, isYou }) => [name, roles, status, isYou])).toEqual([
      ['Ana Ruiz', [], 'active', false],
      ['Open Oona', ['Treasurer'], 'active', false],
      ['Oz', [], 'probationary', false],
      ['Zed Officer', ['officer'], 'active', true],
      [null, [], 'active', false],
      [null, [], 'active', false],
    ])
    expect(people.every(({ joinedAt }) => joinedAt instanceof Date)).toBe(true)
    expect(onHold.map(({ name, status }) => [name, status])).toEqual([
      ['Lapsed Lee', 'lapsed'],
      ['Suspended Sam', 'suspended'],
    ])
  })

  it('is in the order of the page’s language', async () => {
    await add('sub-o', 'Öberg', {}, 'nordic.test')
    await add('sub-z', 'Zander', {}, 'nordic.test')
    const at = async (locale: string) => (await listingFor('nordic.test', ANA, locale)).people.map(({ name }) => name)
    expect(await at('de')).toEqual(['Öberg', 'Zander'])
    expect(await at('sv')).toEqual(['Zander', 'Öberg'])
  })

  it('goes by the name somebody shared where their nickname shows nothing, and says so where that does not either', async () => {
    // Letters of no width, a filler, a blank and an accent on nothing.
    for (const [index, nothing] of ['\u200B', '\u3164', '\u2800 ', '\u0301', '\u202E\u00AD'].entries()) {
      await add(`sub-${index}`, `Named ${index}`, { nickname: nothing }, 'unseen.test')
      await add(`sub-un${index}`, nothing, { nickname: nothing }, 'unseen.test')
    }
    const { people } = await listingFor('unseen.test', ANA, 'en')
    expect(people.map(({ name }) => name)).toEqual(['Named 0', 'Named 1', 'Named 2', 'Named 3', 'Named 4', null, null, null, null, null])
  })

  it('hands over nobody’s account or email address', async () => {
    const pages = [await listingFor(TENANT, ANA, 'en'), await listingFor(TENANT, OFFICER, 'en'), await personFor(TENANT, OFFICER, await idOf('sub-nobody'))]
    expect(Object.keys((await listingFor(TENANT, ANA, 'en')).people[0]).sort()).toEqual(['id', 'isYou', 'joinedAt', 'name', 'roles', 'skills', 'status', 'username'])
    const handed = JSON.stringify(pages)
    expect(handed).not.toContain('sub-')
    expect(handed).not.toContain('@')
  })

  it('goes on to another page past as many as fit on one', async () => {
    await (await db()).insert(members).values(
      Array.from({ length: PEOPLE_A_PAGE + 2 }, (_, index) => ({ tenant: 'many.test', sub: `sub-${index}`, name: `Member ${index}` }))
    )
    const [first, second] = [await listingFor('many.test', ANA, 'en'), await listingFor('many.test', ANA, 'en', 2)]
    expect([first.people.length, first.all, first.last]).toEqual([PEOPLE_A_PAGE, PEOPLE_A_PAGE + 2, 2])
    expect(second.people.map(({ name }) => name)).toEqual([`Member ${PEOPLE_A_PAGE}`, `Member ${PEOPLE_A_PAGE + 1}`])
    expect(second.last).toBe(2)
  })

  it('has a page for each, which only those who may see them can open', async () => {
    const [ana, lapsed] = [await idOf('sub-ana'), await idOf('sub-lapsed')]
    expect(await personFor(TENANT, ANA, ana)).toMatchObject({ name: 'Ana Ruiz', isYou: true })
    for (const id of [lapsed, 'sub-ana', 'nobody', "' or 1=1", crypto.randomUUID()]) expect(await personFor(TENANT, ANA, id)).toBeUndefined()
    expect(await personFor(TENANT, OFFICER, lapsed)).toMatchObject({ name: 'Lapsed Lee', membership: { status: 'lapsed' } })
    // Of another site, nobody.
    expect(await personFor('other.test', OFFICER, ana)).toBeUndefined()
  })

  it('shows one thing for each they turn on, and no other', async () => {
    await add('sub-one', 'One Thing', { roles: ['Secretary'] })
    const id = await idOf('sub-one')
    const nothing = { roles: [], joinedAt: null, email: null }
    const shown = async () => {
      const { roles, joinedAt, email, membership } = (await personFor(TENANT, ANA, id))!
      expect(membership).toBeNull()
      return { roles, joinedAt, email }
    }
    const off = { showsRoles: false, showsSince: false, showsWork: false }
    expect(await shown()).toEqual(nothing)
    // Whoever may let people in is told of it apart, as what the others do not see.
    expect(await personFor(TENANT, OFFICER, id)).toMatchObject({ ...nothing, membership: { status: 'active', roles: ['Secretary'], joinedAt: expect.any(Date) } })
    await updateProfile(TENANT, 'sub-one', { ...off, showsRoles: true })
    expect(await shown()).toEqual({ ...nothing, roles: ['Secretary'] })
    expect((await personFor(TENANT, OFFICER, id))!.membership).toMatchObject({ roles: [], joinedAt: expect.any(Date) })
    await updateProfile(TENANT, 'sub-one', { ...off, showsSince: true })
    expect(await shown()).toEqual({ ...nothing, joinedAt: expect.any(Date) })
  })

  it('shows somebody who may not see it nobody but themselves', async () => {
    const closed = { ...ANA, seesList: false }
    expect((await listingFor(TENANT, closed, 'en')).people.map(({ name }) => name)).toEqual(['Ana Ruiz'])
    expect(await personFor(TENANT, closed, await idOf('sub-ana'))).toMatchObject({ name: 'Ana Ruiz', isYou: true })
    expect(await personFor(TENANT, closed, await idOf('sub-open'))).toBeUndefined()
  })
})
