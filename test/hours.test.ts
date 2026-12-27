import { and, eq, sql } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { answerAsked, askedOf, changeHours, countAsked, deleteHours, digestOf, everybodysHours, findHours, hoursIn, logHours, minutesOfYear, putBack, strikeHours, struckLately, yearsOf } from '@fairgarden/members/lib/hours'
import type { Written } from '@fairgarden/members/lib/hours-written'
import { admitMember, findMember, membershipClaim } from '@fairgarden/members/lib/members'
import { hours, hoursAsked, hoursDeleted, members } from '@fairgarden/members/lib/schema'
import { useDatabase } from './helpers/database'

const TENANT = 'one.test'
/** Long after all of it. */
const LATER = '2027-01-01T12:00'
const swept: Written = { day: '2026-12-24', startedAt: '10:00', minutes: 90, kind: 'work', what: 'Swept the path' }

describe("members' volunteer hours", () => {
  useDatabase()
  let nth = 0
  const form = () => `form-${(nth += 1)}`
  const idOf = async (sub: string, tenant = TENANT) => (await findMember(tenant, sub))!.id
  const add = (sub: string, name: string | null, tenant = TENANT) => admitMember(tenant, { sub, name, status: 'active' })
  /** Sent from a form, which has to be taken. */
  const send = async (one: Parameters<typeof logHours>[1]) => {
    const taken = await logHours(TENANT, one)
    if (taken === 'gone') throw new Error('It was not taken')
    return taken
  }
  const log = async (sub: string, more: Partial<Written> = {}, others: string[] = []) => send({ sub, form: form(), entry: { ...swept, ...more }, with: await Promise.all(others.map((one) => idOf(one))) })
  /** A yes to an entry as it was read. */
  const yes = (minutes: number, read: Written = swept, latest = LATER) => ({ minutes, drawn: digestOf(read), latest })

  beforeAll(async () => {
    await add('ana', 'Ana Ruiz')
    await add('bo', 'Bo Lind')
    await add('officer', 'Zed Officer')
    await add('lapsed', 'Lapsed Lee')
    await (await db()).update(members).set({ status: 'lapsed' }).where(eq(members.sub, 'lapsed'))
    await add('ana', 'Somebody Elsewhere', 'other.test')
  })
  beforeEach(async () => {
    for (const table of [hours, hoursDeleted]) await (await db()).delete(table)
  })

  it('are theirs, newest first, of one year at a time, and of one site', async () => {
    await log('ana', { day: '2025-12-31', what: 'Last year' })
    await log('ana', { day: '2026-01-01', what: 'First' })
    await log('ana', { day: '2026-03-02', startedAt: '09:00', what: 'Morning' })
    await log('ana', { day: '2026-03-02', startedAt: '15:00', what: 'Afternoon' })
    await log('bo', { what: 'Not hers' })
    expect((await hoursIn(TENANT, 'ana', 2026)).map(({ what }) => what)).toEqual(['Afternoon', 'Morning', 'First'])
    expect((await hoursIn(TENANT, 'ana', 2025)).map(({ what, startedAt, day }) => [what, startedAt, day])).toEqual([['Last year', '10:00', '2025-12-31']])
    expect(await yearsOf(TENANT, 'ana')).toEqual([2026, 2025])
    expect(await hoursIn('other.test', 'ana', 2026)).toEqual([])
  })

  it('are one entry for each form, however often that is sent, and as it says last', async () => {
    const one = { sub: 'ana', form: form(), entry: swept }
    const { id } = await send(one)
    expect(await send(one)).toEqual({ id, asked: 0 })
    // Its answer was lost, and they put it right before they sent it again.
    expect((await send({ ...one, entry: { ...swept, minutes: 180, what: 'Swept it all' } })).id).toBe(id)
    expect((await hoursIn(TENANT, 'ana', 2026)).map(({ minutes, what, changedAt }) => [minutes, what, changedAt])).toEqual([[180, 'Swept it all', null]])
    // The same from the next form is another.
    await send({ ...one, form: form() })
    expect(await hoursIn(TENANT, 'ana', 2026)).toHaveLength(2)
  })

  it('are not brought back, or changed back, by a form that is sent again', async () => {
    const one = { sub: 'ana', form: form(), entry: swept }
    const { id } = await send(one)
    await changeHours(TENANT, 'ana', id, { ...swept, minutes: 30 }, digestOf(swept))
    expect(await logHours(TENANT, one)).toBe('gone')
    expect((await findHours(TENANT, id))?.minutes).toBe(30)
    await strikeHours(TENANT, 'officer', id, 'No', digestOf({ ...swept, minutes: 30 }))
    expect(await logHours(TENANT, { ...one, entry: { ...swept, minutes: 30 } })).toBe('gone')
    await putBack(TENANT, 'officer', id, (await findHours(TENANT, id))!.struckAt!.toISOString())
    await deleteHours(TENANT, 'ana', id)
    expect(await logHours(TENANT, one)).toBe('gone')
    expect(await hoursIn(TENANT, 'ana', 2026)).toEqual([])
    // Nothing of it is kept but that.
    expect(await (await db()).select().from(hoursDeleted)).toEqual([{ tenant: TENANT, id, deletedAt: expect.any(Date) }])
  })

  it('are changed by whose they are alone, and not over what was changed meanwhile', async () => {
    const { id } = await log('ana')
    expect(await changeHours(TENANT, 'bo', id, { ...swept, minutes: 5 }, digestOf(swept))).toBe('gone')
    const phone = { ...swept, minutes: 60 }
    expect(await changeHours(TENANT, 'ana', id, phone, digestOf(swept))).toBe('done')
    expect(await changeHours(TENANT, 'ana', id, { ...swept, minutes: 120 }, digestOf(swept))).toEqual({ changed: expect.objectContaining(phone) })
    // Once they know of it, theirs is kept.
    expect(await changeHours(TENANT, 'ana', id, { ...swept, minutes: 120 }, digestOf(phone))).toBe('done')
    expect((await findHours(TENANT, id))?.minutes).toBe(120)
    await deleteHours(TENANT, 'bo', id)
    expect(await findHours(TENANT, id)).toBeDefined()
    await deleteHours(TENANT, 'ana', id)
    expect(await findHours(TENANT, id)).toBeUndefined()
    expect(await changeHours(TENANT, 'ana', id, swept, digestOf(swept))).toBe('gone')
  })

  it('are nobody else’s without their yes', async () => {
    const { id, asked } = await log('ana', {}, ['bo', 'ana', 'lapsed'])
    // Neither whoever logs it, nor somebody whose membership is on hold.
    expect(asked).toBe(1)
    expect(await hoursIn(TENANT, 'bo', 2026)).toEqual([])
    expect(await askedOf(TENANT, 'bo')).toEqual([{ ...swept, id, by: 'Ana Ruiz' }])
    expect([await countAsked(TENANT, 'bo'), await countAsked(TENANT, 'officer')]).toEqual([1, 0])
    // Not for somebody who was not asked.
    expect(await answerAsked(TENANT, 'officer', id, yes(90))).toBe('gone')
    expect(await hoursIn(TENANT, 'officer', 2026)).toEqual([])

    // As long as they say, and no longer than there was time for.
    expect(await answerAsked(TENANT, 'bo', id, yes(15 * 60))).toEqual({ wrong: { hours: 'past-midnight' } })
    expect(await answerAsked(TENANT, 'bo', id, yes(5 * 60, swept, '2026-12-24T12:00'))).toEqual({ wrong: { hours: 'future' } })
    expect(await answerAsked(TENANT, 'bo', id, yes(60))).toBe('done')
    // Sent twice, and then a no from another tab: they have it.
    for (const again of [yes(60), 'no'] as const) expect(await answerAsked(TENANT, 'bo', id, again)).toBe('theirs')
    expect(await hoursIn(TENANT, 'bo', 2026)).toMatchObject([{ ...swept, minutes: 60, askedBy: { name: 'Ana Ruiz' }, loggedBy: null }])
    expect((await hoursIn(TENANT, 'ana', 2026)).map(({ minutes }) => minutes)).toEqual([90])
    expect(await askedOf(TENANT, 'bo')).toEqual([])
  })

  it('come to nothing with a no, which nobody is told of, and the same form asks no second time', async () => {
    const one = { sub: 'ana', form: form(), entry: swept, with: [await idOf('bo')] }
    const { id } = await send(one)
    expect(await answerAsked(TENANT, 'bo', id, 'no')).toBe('done')
    expect(await logHours(TENANT, one)).toEqual({ id, asked: 1 })
    expect(await countAsked(TENANT, 'bo')).toBe(0)
    expect(await hoursIn(TENANT, 'bo', 2026)).toEqual([])
    expect(await answerAsked(TENANT, 'bo', id, yes(60))).toBe('gone')
    // Sent again with somebody else named: they are asked, and who answered is not.
    await send({ ...one, with: [await idOf('bo'), await idOf('officer')] })
    expect([await countAsked(TENANT, 'bo'), await countAsked(TENANT, 'officer')]).toEqual([0, 1])
    await send({ ...one, with: [] })
    expect(await countAsked(TENANT, 'officer')).toBe(0)
  })

  it('are said yes to as they were read, and not as they are by then', async () => {
    const { id } = await log('ana', {}, ['bo'])
    const drank: Written = { ...swept, day: '2025-06-01', kind: 'open', what: 'Drank on the lawn' }
    await changeHours(TENANT, 'ana', id, drank, digestOf(swept))
    expect(await answerAsked(TENANT, 'bo', id, yes(60))).toEqual({ changed: expect.objectContaining(drank) })
    expect([await hoursIn(TENANT, 'bo', 2025), await hoursIn(TENANT, 'bo', 2026), await countAsked(TENANT, 'bo')]).toEqual([[], [], 1])
    expect(await answerAsked(TENANT, 'bo', id, yes(60, drank))).toBe('done')
    expect(await hoursIn(TENANT, 'bo', 2025)).toMatchObject([{ ...drank, minutes: 60 }])
    // A no is to whatever it says.
    const next = await log('ana', {}, ['bo'])
    await changeHours(TENANT, 'ana', next.id, drank, digestOf(swept))
    expect(await answerAsked(TENANT, 'bo', next.id, 'no')).toBe('done')
  })

  it('are asked about as they are now, until they are gone, or for 60 days', async () => {
    const { id } = await log('ana', {}, ['bo'])
    await changeHours(TENANT, 'ana', id, { ...swept, minutes: 30, what: 'Swept half of it' }, digestOf(swept))
    expect(await askedOf(TENANT, 'bo')).toMatchObject([{ minutes: 30, what: 'Swept half of it' }])
    const ago = async (days: number) => void (await (await db()).update(hoursAsked).set({ createdAt: sql`now() - ${days} * interval '1 day'` }))
    await ago(59)
    expect(await countAsked(TENANT, 'bo')).toBe(1)
    await ago(61)
    expect([await countAsked(TENANT, 'bo'), await askedOf(TENANT, 'bo'), await answerAsked(TENANT, 'bo', id, yes(30))]).toEqual([0, [], 'gone'])
    await ago(1)
    await deleteHours(TENANT, 'ana', id)
    expect(await countAsked(TENANT, 'bo')).toBe(0)
  })

  it('that somebody else logged say who, and are changed as any other', async () => {
    const { id } = await send({ sub: 'bo', form: form(), entry: swept, loggedBy: 'officer' })
    expect(await findHours(TENANT, id)).toMatchObject({ sub: 'bo', loggedBy: { name: 'Zed Officer' }, askedBy: null, changedAt: null })
    expect(await changeHours(TENANT, 'bo', id, { ...swept, minutes: 15 }, digestOf(swept))).toBe('done')
    expect((await findHours(TENANT, id))?.changedAt).toEqual(expect.any(Date))
  })

  it('count for nothing once struck, and stay with who, when and why', async () => {
    const { id } = await log('ana', {}, ['bo'])
    // Not one's own, and not one that was changed since it was read.
    expect(await strikeHours(TENANT, 'ana', id, 'No', digestOf(swept))).toBe('gone')
    expect(await strikeHours(TENANT, 'officer', id, 'No', digestOf({ ...swept, minutes: 1 }))).toEqual({ changed: expect.objectContaining(swept) })
    expect(await strikeHours(TENANT, 'officer', id, 'The garden was closed that day.', digestOf(swept))).toBe('done')
    expect(await strikeHours(TENANT, 'bo', id, 'Another', digestOf(swept))).toBe('gone')
    expect(await struckLately(TENANT, 'ana')).toMatchObject([{ id, struckAt: expect.any(Date), struckBy: { name: 'Zed Officer' }, struckBecause: 'The garden was closed that day.' }])
    // It is not theirs to change or delete any more, and nobody is asked about it.
    expect(await changeHours(TENANT, 'ana', id, { ...swept, minutes: 1 }, digestOf(swept))).toBe('gone')
    await deleteHours(TENANT, 'ana', id)
    expect(await hoursIn(TENANT, 'ana', 2026)).toHaveLength(1)
    expect(await countAsked(TENANT, 'bo')).toBe(0)
    expect((await everybodysHours(TENANT, { sub: 'officer' }, 'en', 2026, '2026-12')).find(({ name }) => name === 'Ana Ruiz')?.year).toEqual({ open: 0, work: 0 })
    expect(await minutesOfYear(TENANT, 'ana', 2026)).toBe(0)
  })

  it('count again as they were once put back, and keep that they were struck, each time', async () => {
    const { id } = await log('ana', {}, ['bo'])
    await strikeHours(TENANT, 'officer', id, 'It was closed.', digestOf(swept))
    const struck = async () => (await findHours(TENANT, id))!.struckAt!.toISOString()
    const first = await struck()
    // Not by whose they are.
    await putBack(TENANT, 'ana', id, first)
    expect(await minutesOfYear(TENANT, 'ana', 2026)).toBe(0)
    await putBack(TENANT, 'officer', id, first)
    // Nothing more comes of a second time.
    await putBack(TENANT, 'officer', id, first)
    const undone = { struckAt: expect.any(Date), struckBy: { name: 'Zed Officer' }, because: 'It was closed.', at: expect.any(Date), by: { name: 'Zed Officer' } }
    expect(await struckLately(TENANT, 'ana')).toMatchObject([{ ...swept, struckAt: null, struckBy: null, struckBecause: null, undone: [undone] }])
    expect(await minutesOfYear(TENANT, 'ana', 2026)).toBe(90)
    // Whoever had not answered yet is asked again.
    expect(await countAsked(TENANT, 'bo')).toBe(1)
    await strikeHours(TENANT, 'officer', id, 'It was, after all.', digestOf(swept))
    expect(await struckLately(TENANT, 'ana')).toMatchObject([{ struckBecause: 'It was, after all.', undone: [undone] }])
    // From a page that still has the first strike, whose reason is all that was read.
    await putBack(TENANT, 'officer', id, first)
    expect((await findHours(TENANT, id))?.struckBecause).toBe('It was, after all.')
    // Theirs to change once it counts.
    await putBack(TENANT, 'officer', id, await struck())
    expect((await findHours(TENANT, id))?.undone).toHaveLength(2)
    expect(await changeHours(TENANT, 'ana', id, { ...swept, minutes: 1 }, digestOf(swept))).toBe('done')
    await (await db()).update(hours).set({ undone: sql`jsonb_set(${hours.undone}, '{1,at}', '"2020-01-01T00:00:00.000Z"')` })
    expect(await struckLately(TENANT, 'ana')).toEqual([])
  })

  it('are added up for everybody, by name, with those on hold only where they have any', async () => {
    await log('ana', { minutes: 30 })
    await log('ana', { minutes: 60, kind: 'open', day: '2026-11-30' })
    await log('ana', { minutes: 600, day: '2025-12-24' })
    const table = async () => (await everybodysHours(TENANT, { sub: 'officer' }, 'en', 2026, '2026-12')).map(({ name, year, month, isYou }) => [name, year, month, isYou])
    const none = { open: 0, work: 0 }
    expect(await table()).toEqual([
      ['Ana Ruiz', { open: 60, work: 30 }, { open: 0, work: 30 }, false],
      ['Bo Lind', none, none, false],
      ['Zed Officer', none, none, true],
    ])
    await log('lapsed')
    expect((await table()).map(([name]) => name)).toEqual(['Ana Ruiz', 'Bo Lind', 'Lapsed Lee', 'Zed Officer'])
  })

  it('leave with a member, and are in no claim of theirs', async () => {
    await add('leaves', 'Leaves Soon')
    await log('leaves', {}, ['bo'])
    expect(JSON.stringify(membershipClaim((await findMember(TENANT, 'leaves'))!))).not.toMatch(/hour|minute|swept/i)
    await (await db()).delete(members).where(and(eq(members.tenant, TENANT), eq(members.sub, 'leaves')))
    expect(await (await db()).select().from(hours)).toEqual([])
    expect(await countAsked(TENANT, 'bo')).toBe(0)
  })
})
