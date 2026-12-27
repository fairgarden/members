import { randomUUID } from 'node:crypto'
import { and, eq, inArray, sql } from 'drizzle-orm'
import { beforeAll, beforeEach, describe, expect, it } from 'vitest'
import { db } from '@fairgarden/members/lib/db'
import { countMembers, dayKept, doneUpTo, ENOUGH, everybodysMonths, happened, latelyFor, latestOf, monthsBefore, monthsOf, ROUNDED, type Done, type Happening } from '@fairgarden/members/lib/home'
import { addedFrom, answerAsked, changeHours, deleteHours, digestOf, findHours, logHours, strikeHours } from '@fairgarden/members/lib/hours'
import { dayNow, monthOf, NO_MINUTES, yearNow } from '@fairgarden/members/lib/hours-written'
import { admitMember, findMember } from '@fairgarden/members/lib/members'
import { hours, hoursDeleted, members } from '@fairgarden/members/lib/schema'
import { useDatabase } from './helpers/database'

const TENANT = 'one.test'
const YEAR = yearNow()
const DAY_MS = 24 * 60 * 60 * 1000
/** So many days ago. */
const ago = (days: number) => dayNow(Date.now() - days * DAY_MS)
const LATER = `${YEAR + 2}-01-01T12:00`

describe('what a member’s first page says of volunteer hours', () => {
  useDatabase()

  /** An entry as it is kept, whoever sent it and when. */
  const keep = async (sub: string, day: string, more: Partial<typeof hours.$inferInsert> = {}, tenant = TENANT) => {
    const id = randomUUID()
    await (await db()).insert(hours).values({ tenant, id, sub, day, minutes: 60, kind: 'work', what: 'Swept', ...more })
    return id
  }
  const change = async (sub: string, to: Partial<typeof members.$inferInsert>) => (await db()).update(members).set(to).where(eq(members.sub, sub))
  const lately = (sub: string, seesList = true) => latelyFor(TENANT, { sub, seesList })
  const PEOPLE = ['ana', 'bo', 'cy', 'dee', 'eli', 'fay']

  beforeAll(async () => {
    for (const sub of PEOPLE) await admitMember(TENANT, { sub, name: `${sub} Legal`, status: 'active' })
    await admitMember('other.test', { sub: 'ana', name: 'Somebody Elsewhere', status: 'active' })
  })
  beforeEach(async () => {
    for (const table of [hours, hoursDeleted]) await (await db()).delete(table)
    await (await db()).update(members).set({ showsWork: false, status: 'active', nickname: sql`${members.sub}` })
  })

  describe('their own, by month,', () => {
    it('are twelve sums, by kind, of what counts in one year on one site', async () => {
      await keep('ana', `${YEAR}-01-01`)
      await keep('ana', `${YEAR}-01-31`, { minutes: 30, kind: 'open' })
      await keep('ana', `${YEAR}-01-31`, { minutes: 15 })
      await keep('ana', `${YEAR}-12-31`, { minutes: 10 })
      await keep('ana', `${YEAR}-02-01`, { struckAt: new Date(), struckBy: 'bo', struckBecause: 'Twice' })
      await keep('ana', `${YEAR - 1}-12-31`)
      await keep('ana', `${YEAR + 1}-01-01`)
      await keep('bo', `${YEAR}-03-01`)
      await keep('ana', `${YEAR}-04-01`, {}, 'other.test')
      const months = await monthsOf(TENANT, 'ana', YEAR)
      expect(months).toHaveLength(12)
      expect([months[0], months[11]]).toEqual([{ open: 30, work: 75 }, { open: 0, work: 10 }])
      expect(months.slice(1, 11)).toEqual(Array.from({ length: 10 }, () => NO_MINUTES))
      expect(await monthsOf(TENANT, 'cy', YEAR)).toEqual(Array.from({ length: 12 }, () => NO_MINUTES))
    })
  })

  it('has the last five they logged that count, whichever year that was in, with as much of the words as a table has room for', async () => {
    await keep('ana', `${YEAR - 1}-12-30`, { what: 'Last year' })
    await keep('ana', `${YEAR - 1}-12-29`, { what: 'Before that' })
    for (const [day, what] of [['01', `Dug\n\n a bed ${'and dug '.repeat(40)}`], ['02', 'Two'], ['03', 'Three'], ['04', 'Four']]) await keep('ana', `${YEAR}-01-${day}`, { what, minutes: 45 })
    await keep('ana', `${YEAR}-01-05`, { what: 'Struck', struckAt: new Date(), struckBy: 'bo', struckBecause: 'Twice' })
    await keep('bo', `${YEAR}-01-06`, { what: 'His' })
    const latest = await latestOf(TENANT, 'ana')
    expect(latest.map(({ what }) => what.slice(0, 9))).toEqual(['Four', 'Three', 'Two', 'Dug a bed', 'Last year'])
    expect(latest[0]).toEqual({ day: `${YEAR}-01-04`, what: 'Four', minutes: 45 })
    expect(latest[3].what).toHaveLength(80)
    expect(await latestOf(TENANT, 'cy')).toEqual([])
  })

  it('counts the members there are, none of them on hold, and how many of those came this year', async () => {
    const tenant = 'count.test'
    for (const [sub, status, day] of [['a', 'active', `${YEAR}-01-01`], ['b', 'probationary', `${YEAR}-12-31`], ['c', 'active', `${YEAR - 1}-12-31`], ['d', 'suspended', `${YEAR}-03-01`], ['e', 'lapsed', `${YEAR - 3}-03-01`]] as const) {
      await admitMember(tenant, { sub, name: sub, status: 'active' })
      await (await db()).update(members).set({ status, joinedAt: new Date(`${day}T00:00:00Z`) }).where(and(eq(members.tenant, tenant), eq(members.sub, sub)))
    }
    expect(await countMembers(tenant, YEAR)).toEqual({ all: 3, came: 2 })
    expect(await countMembers('nobody.test', YEAR)).toEqual({ all: 0, came: 0 })
    await (await db()).delete(members).where(eq(members.tenant, tenant))
  })

  describe('everybody’s, by month,', () => {
    const NOW = '2026-02'
    const logged = async (month: string, people: readonly string[], more: Partial<typeof hours.$inferInsert> = {}) => {
      for (const sub of people) await keep(sub, `${month}-10`, more)
    }
    const everybodys = async (month: string, now = NOW) => (await everybodysMonths(TENANT, now)).find((one) => one.month === month)?.minutes

    it('are of the last twelve that are over, whichever year those are in', async () => {
      expect(monthsBefore('2026-02', 3)).toEqual(['2025-11', '2025-12', '2026-01'])
      expect(monthsBefore('2026-01', 12)).toEqual(Array.from({ length: 12 }, (_, at) => `2025-${String(at + 1).padStart(2, '0')}`))
      await logged('2025-01', PEOPLE)
      await logged('2025-02', PEOPLE)
      await logged('2026-01', PEOPLE)
      await logged('2026-02', PEOPLE)
      const found = await everybodysMonths(TENANT, NOW)
      expect(found.map(({ month }) => month)).toEqual(monthsBefore(NOW, 12))
      expect(found.flatMap(({ month, minutes }) => (minutes === null ? [] : [[month, minutes]]))).toEqual([['2025-02', 300], ['2026-01', 300]])
      // By the day it is where whoever asks last can be: the one they are in is never among them.
      expect((await everybodysMonths(TENANT)).map(({ month }) => month)).toEqual(monthsBefore(monthOf(dayNow()), 12))
    })

    it('are about what five people or more logged together, and nothing of four, nor of none', async () => {
      expect([ENOUGH, ROUNDED]).toEqual([5, 300])
      await logged('2025-10', PEOPLE.slice(0, 5))
      await logged('2025-11', PEOPLE.slice(0, 4))
      expect([await everybodys('2025-10'), await everybodys('2025-11'), await everybodys('2025-12')]).toEqual([300, null, null])
    })

    it('tell nobody how long somebody took, looked at before and after', async () => {
      await logged('2026-01', PEOPLE.slice(0, 5), { minutes: 180 })
      const before = await everybodys('2026-01')
      await logged('2026-01', ['fay'], { minutes: 135 })
      expect([before, await everybodys('2026-01')]).toEqual([900, 900])
    })

    it('are nothing where they come out as nothing', async () => {
      await logged('2026-01', PEOPLE.slice(0, 5), { minutes: 15 })
      expect(await everybodys('2026-01')).toBeNull()
      await logged('2026-01', ['fay'], { minutes: 75 })
      expect(await everybodys('2026-01')).toBe(300)
    })

    it('count people, and not how often one of them logged', async () => {
      for (let time = 0; time < 5; time += 1) await logged('2026-01', ['ana'])
      await logged('2026-01', PEOPLE.slice(1, 4))
      expect(await everybodys('2026-01')).toBeNull()
      // The fifth is of another site, of another year, or was struck.
      await keep('ana', '2026-01-10', {}, 'other.test')
      await keep('eli', '2025-01-10')
      const id = await keep('eli', '2026-01-10', { minutes: 120, struckAt: new Date(), struckBy: 'bo', struckBecause: 'Twice' })
      expect(await everybodys('2026-01')).toBeNull()
      await (await db()).update(hours).set({ struckAt: null, struckBy: null, struckBecause: null }).where(eq(hours.id, id))
      expect(await everybodys('2026-01')).toBe(10 * 60)
    })
  })

  describe('lately,', () => {
    it('are their own last ten, the last day first, and none of three months ago', async () => {
      for (let day = 0; day < 12; day += 1) await keep('ana', ago(day), { what: `Day ${day}`, minutes: 45 })
      const found = await lately('ana')
      expect(found.map(({ what }) => what)).toEqual(Array.from({ length: 10 }, (_, day) => `Day ${day}`))
      expect(found[0]).toEqual({ who: null, what: 'Day 0', day: ago(0), minutes: 45, isLoggedFor: false, with: null })
      await (await db()).delete(hours)
      await keep('ana', ago(91))
      await keep('ana', ago(2), { struckAt: new Date(), struckBy: 'bo', struckBecause: 'Twice' })
      expect(await lately('ana')).toEqual([])
    })

    it('have nobody else in them who did not choose it, and no name of theirs', async () => {
      await keep('bo', ago(0), { what: 'Only for Bo' })
      expect(await lately('ana')).toEqual([])
      await change('bo', { showsWork: true })
      // Only what they did and the day: how long it was is not in it.
      expect(await lately('ana')).toEqual([{ who: { names: ['bo'], others: 0 }, what: 'Only for Bo', day: ago(0), minutes: null, isLoggedFor: false, with: null }])
      expect(JSON.stringify(await lately('ana'))).not.toMatch(/Legal|60/)
      // Whoever does not see the members sees nothing of them here, and theirs is theirs either way.
      expect(await lately('ana', false)).toEqual([])
      expect(await lately('bo', false)).toMatchObject([{ who: null, minutes: 60 }])
    })

    it('have nothing of somebody on hold, nor of what was struck', async () => {
      await change('bo', { showsWork: true, status: 'suspended' })
      await keep('bo', ago(0))
      await change('cy', { showsWork: true })
      await keep('cy', ago(0), { struckAt: new Date(), struckBy: 'bo', struckBecause: 'Not so' })
      expect(await lately('ana')).toEqual([])
      await change('bo', { status: 'probationary' })
      expect(await lately('ana')).toMatchObject([{ who: { names: ['bo'] } }])
    })

    /** What somebody logs with others, who say yes to it. */
    const together = async (by: string, what: string, others: readonly string[], day = ago(1)) => {
      const ids = await Promise.all(others.map(async (sub) => (await findMember(TENANT, sub))!.id))
      const { id } = (await logHours(TENANT, { sub: by, form: what, entry: { day, startedAt: null, minutes: 60, kind: 'work', what }, with: ids })) as { id: string }
      for (const sub of others) expect(await answerAsked(TENANT, sub, id, { minutes: 90, drawn: digestOf((await findHours(TENANT, id))!), latest: LATER })).toBe('done')
      return id
    }

    it('have words in them only where whoever wrote those shows theirs', async () => {
      await together('ana', 'Moved the bed with Bo before my operation', ['bo'])
      await change('bo', { showsWork: true })
      // He chose to show what he does, and she did not choose to show what she wrote.
      expect(await lately('cy')).toEqual([])
      expect(await lately('bo')).toMatchObject([{ who: null, with: { names: [], others: 1 } }])
      await change('ana', { showsWork: true })
      expect(await lately('cy')).toMatchObject([{ who: { names: ['ana', 'bo'], others: 0 }, what: 'Moved the bed with Bo before my operation' }])
      for (const hers of [{ showsWork: false }, { showsWork: true, status: 'suspended' as const }]) {
        await change('ana', hers)
        expect(await lately('cy')).toEqual([])
      }
      // What an officer wrote of him is for him.
      await change('ana', { showsWork: true, status: 'active' })
      await keep('bo', ago(0), { what: 'Kept home by his knee', loggedBy: 'dee' })
      expect(JSON.stringify([await lately('cy'), await lately('dee')])).not.toContain('knee')
      expect(await lately('bo')).toMatchObject([{ what: 'Kept home by his knee', isLoggedFor: true, with: null }, { who: null }])
    })

    it('say whom they worked with only by a name that is shown, and have what several did once', async () => {
      const id = await together('bo', 'Together', ['ana', 'cy'])
      expect(await lately('ana')).toMatchObject([{ what: 'Together', minutes: 90, with: { names: [], others: 1 } }])
      // Nobody told him that they said yes.
      expect(await lately('bo')).toMatchObject([{ who: null, with: null }])
      await change('bo', { showsWork: true })
      expect(await lately('ana')).toMatchObject([{ who: null, with: { names: ['bo'], others: 0 } }])
      await change('cy', { showsWork: true })
      expect(await lately('ana')).toMatchObject([{ who: null, with: { names: ['bo', 'cy'], others: 0 } }])
      expect(await lately('bo')).toMatchObject([{ who: null, minutes: 60, with: { names: ['cy'], others: 0 } }])
      expect(await lately('dee')).toMatchObject([{ who: { names: ['bo', 'cy'], others: 0 }, minutes: null, with: null }])
      // Who does not see the members is not told a name here either.
      expect(await lately('ana', false)).toMatchObject([{ with: { names: [], others: 1 } }])
      // Whatever becomes of his, they go by it.
      await deleteHours(TENANT, 'bo', id)
      expect(await lately('dee')).toMatchObject([{ who: { names: ['cy'], others: 0 } }])
      expect(await lately('ana')).toHaveLength(1)
    })

    it('have in words of its own what somebody changed that they said yes to', async () => {
      const id = await together('bo', 'Clean-up', ['cy'])
      for (const sub of ['bo', 'cy']) await change(sub, { showsWork: true })
      const his = (await findHours(TENANT, addedFrom(TENANT, 'cy', id)))!
      const { day, startedAt, minutes, kind } = his
      expect(await changeHours(TENANT, 'cy', his.id, { day, startedAt, minutes, kind, what: 'Fixed the gate' }, digestOf(his))).toBe('done')
      expect((await lately('ana')).map(({ who, what }) => [who?.names, what])).toEqual(expect.arrayContaining([[['bo'], 'Clean-up'], [['cy'], 'Fixed the gate']]))
    })

    it('have a work day once, with two names and how many more, and one’s own whatever the others did', async () => {
      const CREW = ['kofi', 'oswald', ...Array.from({ length: 8 }, (_, at) => `crew${at}`)]
      for (const sub of CREW) await admitMember(TENANT, { sub, name: `${sub} Legal`, status: 'active' })
      await change('kofi', { nickname: 'Kofi' })
      await change('oswald', { nickname: 'Oswald' })
      await together('kofi', 'Spring clean-up', [...CREW.slice(1), 'ana'])
      for (const sub of CREW) await change(sub, { showsWork: true })
      expect(await lately('bo')).toMatchObject([{ who: { names: ['Kofi', 'Oswald'], others: 8 }, what: 'Spring clean-up' }])
      expect(await lately('ana')).toMatchObject([{ who: null, what: 'Spring clean-up', with: { names: ['Kofi', 'Oswald'], others: 8 } }])
      // Of those who gave no name there is a number too.
      await (await db()).update(members).set({ nickname: null, name: null }).where(eq(members.sub, 'oswald'))
      expect((await lately('bo'))[0].who).toMatchObject({ names: ['Kofi', expect.any(String)], others: 8 })
      expect(JSON.stringify(await lately('bo'))).not.toMatch(/oswald|\[null|,null\]/)

      for (let nth = 0; nth < 12; nth += 1) await keep(CREW[nth % 5], ago(0), { what: `Later ${nth}` })
      const [found, theirs] = [await lately('ana'), await lately('bo')]
      expect([found.length, found.at(-1)?.what, found.filter(({ who }) => who === null).length]).toEqual([10, 'Spring clean-up', 1])
      expect(theirs).toHaveLength(10)
      expect(theirs.some(({ what }) => what === 'Spring clean-up')).toBe(false)
      await (await db()).delete(members).where(inArray(members.sub, CREW))
    })

    it('have his again once hers is struck', async () => {
      await change('bo', { showsWork: true })
      const id = await together('bo', 'Together', ['ana'])
      expect(await lately('ana')).toMatchObject([{ who: null }])
      const hers = (await findHours(TENANT, addedFrom(TENANT, 'ana', id)))!
      expect(await strikeHours(TENANT, 'bo', hers.id, 'Not hers', digestOf(hers))).toBe('done')
      expect(await lately('ana')).toMatchObject([{ who: { names: ['bo'] } }])
    })

    it('are on one line, with as much of the words as there is room for', async () => {
      await keep('ana', ago(0), { what: `  Dug\n\n a   bed ${'👩‍🌾'.repeat(300)}` })
      const [{ what }] = await lately('ana')
      expect(what).toMatch(/^Dug a bed 👩‍🌾/)
      expect([...new Intl.Segmenter().segment(what)]).toHaveLength(160)
      expect(what.endsWith('👩‍🌾…')).toBe(true)
    })
  })

  describe('all of what was done,', () => {
    const from = (until?: string, seesList = true) => doneUpTo(TENANT, { sub: 'ana', seesList }, until)

    it('is there by whole days, each once, down to three months ago, and in all of its words', async () => {
      await change('bo', { showsWork: true })
      const long = 'Weeded the long bed '.repeat(20).trim()
      await keep('ana', ago(0), { what: long })
      // The page is full in the middle of a day, which stays whole; between that and the next there is nothing for a while.
      for (let nth = 0; nth < 30; nth += 1) await keep('bo', ago(3), { what: `Third ${nth}` })
      for (let nth = 0; nth < 30; nth += 1) await keep(nth % 2 ? 'ana' : 'bo', ago(9), { what: `Ninth ${nth}` })
      for (let nth = 0; nth < 5; nth += 1) await keep('bo', ago(40), { what: `Fortieth ${nth}` })
      await keep('ana', ago(90), { what: 'The last there is' })
      await keep('ana', ago(91), { what: 'Too long ago' })
      const newest = await from()
      expect([newest.done[0].what, newest.done.length, newest.older]).toEqual([long, 61, ago(40)])
      const older = await from(newest.older!)
      expect([older.done.length, older.done.at(-1)?.what, older.older]).toEqual([6, 'The last there is', null])
      const all = [...newest.done, ...older.done].map(({ what }) => what)
      expect(new Set(all).size).toBe(all.length)
      // Of the others only for whoever may see who they are.
      expect((await from(undefined, false)).done).toHaveLength(17)
    })

    it('has no more after the last, and nothing where there is none', async () => {
      for (let nth = 0; nth < 40; nth += 1) await keep('ana', ago(nth), { what: `${nth}` })
      expect(await from()).toMatchObject({ older: null, done: { length: 40 } })
      expect(await from(ago(60))).toEqual({ done: [], older: null })
    })

    it('is asked for by a day there can be anything of', () => {
      for (const day of [ago(0), ago(90)]) expect(dayKept(day)).toBe(day)
      for (const day of [ago(-2), ago(91), '2026-02-30', 'today', '', `${ago(1)}T00:00`]) expect(dayKept(day), day).toBeUndefined()
    })
  })

  describe('what else happened', () => {
    const done = (day: number, who: Done['who']): Done => ({ who, what: `Day ${day}`, day: ago(day), minutes: null, isLoggedFor: false, with: null })
    const theirs = { names: ['bo'], others: 0 }
    const rules: Happening = { is: 'rules-changed', day: ago(3), from: null }

    it('is among it by its day', () => {
      expect(happened([done(1, theirs), done(3, null), done(5, theirs)], [rules]).map(({ is, day }) => [is, day])).toEqual([['done', ago(1)], ['rules-changed', ago(3)], ['done', ago(3)], ['done', ago(5)]])
      expect(happened([], [])).toEqual([])
      expect(happened([], [rules])).toEqual([rules])
    })

    it('takes the room of the last there is, and never of one’s own where that is alone', () => {
      const names = (all: Happening[]) => all.map((one) => (one.is === 'done' ? one.done.what : one.is))
      expect(names(happened([done(1, theirs), done(2, theirs), done(9, null)], [rules], 3))).toEqual(['Day 1', 'Day 2', 'Day 9'])
      expect(names(happened([done(1, theirs), done(5, theirs), done(9, null)], [rules], 3))).toEqual(['Day 1', 'rules-changed', 'Day 9'])
      expect(names(happened([done(1, null), done(5, theirs), done(9, null)], [rules], 3))).toEqual(['Day 1', 'rules-changed', 'Day 5'])
    })
  })
})
