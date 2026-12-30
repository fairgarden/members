import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Said, Stretch } from '@fairgarden/members/lib/availability-written'
import { useServices, type Asked } from './helpers/asking'
import { useDatabase } from './helpers/database'
import { workedOut } from './helpers/worked-out'

/** How many are free when: only for the services it is for, only as a count, and never as one that tells of somebody. */

const TENANT = 'elm.example'
const SERVICES = { meetings: `https://${TENANT}/meetings`, procedure: `https://${TENANT}/procedure`, delivery: `https://${TENANT}/delivery` }

const load = async () => {
  vi.resetModules()
  for (const [name, value] of Object.entries({
    FG_MEMBERS_ID_URL: 'https://{tenant}/id',
    FG_MEMBERS_PROCEDURE_URL: 'https://{tenant}/procedure',
    FG_MEMBERS_SERVICE_MEETINGS_URL: 'https://{tenant}/meetings',
    FG_MEMBERS_SERVICE_DELIVERY_URL: 'https://{tenant}/delivery',
    FG_MEMBERS_SECRET: 'a-test-secret',
    FG_POLICY_BUNDLE: 'none',
    FG_TENANT: '',
    FG_MEMBERS_URL: '',
    VERCEL_ENV: '',
  })) vi.stubEnv(name, value)
  return { ...(await import('@fairgarden/members/lib/availability-reviews')), kept: await import('@fairgarden/members/lib/availability'), db: await import('@fairgarden/members/lib/db') }
}

const tuesdays = (from: string, to: string): Stretch => ({ days: ['tuesday'], from, to })

describe('when members are free', () => {
  const database = useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  let services: Awaited<ReturnType<typeof useServices>>

  beforeAll(async () => {
    services = await useServices(SERVICES)
  })
  beforeEach(async () => {
    services.publish()
    for (const table of ['members_availability_questions', 'members_members']) await database.pool.query(`delete from ${table}`)
    app = await load()
    for (const sub of ['ana', 'ben', 'cam', 'dee', 'eli', 'fay', 'gus', 'hal']) await join(sub)
    await join('away', 'suspended')
    await join('ana', 'active', 'oak.example')
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  const join = (sub: string, status = 'active', tenant = TENANT) => database.pool.query('insert into members_members (tenant, sub, name, status) values ($1, $2, $2, $3)', [tenant, sub, status])
  const says = (sub: string, times: Stretch[], more: Partial<Said> = {}) => app.kept.keepAvailability(TENANT, sub, { usual: [], times, purposes: ['meetings', 'volunteering'], ...more })
  /** Days go by, for what was asked. */
  const later = (days: number) => database.pool.query(`update members_availability_questions set asked_at = asked_at - $1 * interval '1 day'`, [days])

  const reviewed = async (spec: Record<string, unknown>, { by = 'meetings', ...as }: Asked & { by?: string } = {}) => {
    const body = { apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'AvailabilityReview', spec: { purpose: 'Meeting', minutes: 60, ...spec } }
    return app.reviewAvailability(await services.request(by, TENANT, '/api/v1alpha1/availabilityreviews', 'fg-availability+jwt', body, as), `host~${TENANT}`)
  }
  interface Status {
    of: number
    answered: number
    reason?: string
    countedAt?: string
    slots: { day: string; starts: string; free: number }[]
    suggested: { day: string; starts: string; ends: string; free: number }[]
  }
  const asks = async (accounts: string[], more: Record<string, unknown> = {}): Promise<Status> => {
    const response = await reviewed({ accounts, ...more })
    expect(response.status).toBe(200)
    return (await response.json()).status
  }
  const freeAt = ({ slots }: Status, day: string, starts: string) => slots.find((slot) => slot.day === day && slot.starts === starts)?.free

  describe('is kept as they said it', () => {
    it('for nobody but them, until they take it back', async () => {
      await says('ana', [tuesdays('18:00', '20:00')], { usual: ['weekday-evenings'], purposes: ['meetings'] })
      expect(await app.kept.findAvailability(TENANT, 'ana')).toEqual({ usual: ['weekday-evenings'], times: [tuesdays('18:00', '20:00')], purposes: ['meetings'], lookedOverAt: expect.any(Date) })
      expect(await app.kept.findAvailability('oak.example', 'ana')).toBeUndefined()
      await app.kept.forgetAvailability(TENANT, 'ana')
      expect(await app.kept.findAvailability(TENANT, 'ana')).toBeUndefined()
    })

    it('with other times for volunteering, where they have some', async () => {
      const [evenings, mornings] = [[tuesdays('18:00', '20:00')], [tuesdays('08:00', '10:00')]]
      await says('ana', evenings, { volunteering: { usual: [], times: mornings } })
      expect(await app.kept.findAvailability(TENANT, 'ana')).toMatchObject({ times: evenings, volunteering: { usual: [], times: mornings } })
      await says('ana', mornings)
      expect(await app.kept.findAvailability(TENANT, 'ana')).not.toHaveProperty('volunteering')
    })

    it('and goes with everything else that is theirs', async () => {
      await says('ana', [tuesdays('18:00', '20:00')])
      await asks(['ana', 'ben'])
      await database.pool.query('delete from members_members where tenant = $1 and sub = $2', [TENANT, 'ana'])
      expect((await database.pool.query('select sub from members_availability')).rows).toEqual([])
      expect((await database.pool.query('select sub from members_availability_asked_about')).rows).toEqual([{ sub: 'ben' }])
    })

    it('and after six months is asked about again, once they have not looked it over', async () => {
      expect(await app.kept.lookedOverLongAgo(TENANT, 'ana')).toBeUndefined()
      await says('ana', [tuesdays('18:00', '20:00')])
      expect(await app.kept.lookedOverLongAgo(TENANT, 'ana')).toBeUndefined()
      await database.pool.query(`update members_availability set looked_over_at = now() - interval '7 months'`)
      expect(await app.kept.lookedOverLongAgo(TENANT, 'ana')).toBeInstanceOf(Date)
      // The same again is looked over.
      await says('ana', [tuesdays('18:00', '20:00')])
      expect(await app.kept.lookedOverLongAgo(TENANT, 'ana')).toBeUndefined()
    })
  })

  describe('is told', () => {
    it('as how many are free at each time, and the best of those, and never who', async () => {
      await says('ana', [tuesdays('18:00', '20:00')])
      await says('ben', [], { usual: ['weekday-evenings'] })
      await says('cam', [tuesdays('18:30', '19:30')])
      const response = await reviewed({ accounts: ['ana', 'ben', 'cam', 'dee', 'away', 'nobody'], from: '17:00', to: '21:00' })
      const body = await response.json()
      expect(response.headers.get('cache-control')).toBe('no-store')
      expect(body).toMatchObject({ apiVersion: 'members.fairgarden.org/v1alpha1', kind: 'AvailabilityReview', spec: { purpose: 'Meeting', minutes: 60, from: '17:00', to: '21:00' } })
      const status: Status = body.status
      // One is on hold, and one is nobody here.
      expect([status.of, status.answered, status.reason]).toEqual([4, 3, undefined])
      expect(status.slots).toHaveLength(7 * 7)
      expect([freeAt(status, 'tuesday', '18:00'), freeAt(status, 'tuesday', '18:30'), freeAt(status, 'monday', '18:30'), freeAt(status, 'sunday', '18:30')]).toEqual([2, 3, 1, 0])
      expect(status.suggested[0]).toEqual({ day: 'tuesday', starts: '18:30', ends: '19:30', free: 3 })
      expect(JSON.stringify(status)).not.toMatch(/ana|ben|cam|dee/)
      expect(Date.parse(status.countedAt!)).toBeGreaterThan(Date.now() - 60_000)
    })

    it('of nobody, where fewer than three said anything', async () => {
      await says('ana', [tuesdays('18:00', '20:00')])
      await says('ben', [tuesdays('18:00', '20:00')])
      await says('away', [tuesdays('18:00', '20:00')])
      expect(await asks(['ana', 'ben', 'cam', 'away'])).toEqual({ of: 4, answered: 0, reason: 'TooFew', slots: [], suggested: [] })
      expect(await asks([])).toEqual({ of: 0, answered: 0, reason: 'TooFew', slots: [], suggested: [] })
      // Twice the same is one.
      expect(await asks(['ana', 'ana', 'ben'])).toMatchObject({ of: 2, reason: 'TooFew' })
    })

    it('of nobody in the same words, whether they said when they are free, didn’t, are on hold, or are nobody here', async () => {
      for (const sub of ['ana', 'ben', 'away']) await says(sub, [tuesdays('18:00', '20:00')])
      const others = [['cam'], ['away'], ['nobody']]
      const [alone, ...same] = await Promise.all([['ana'], ...others].map((accounts) => asks(accounts)))
      expect(alone).toEqual({ of: 1, answered: 0, reason: 'TooFew', slots: [], suggested: [] })
      for (const one of same) expect(one).toEqual(alone)
      // Nor beside somebody who did, or in a longer list of people who aren't here.
      const [beside, ...asWell] = await Promise.all([['ana'], ...others].map((accounts) => asks(['ben', 'x', 'y', ...accounts])))
      for (const one of asWell) expect(one).toEqual(beside)
    })

    it('for a meeting without whoever only volunteers, and the other way around', async () => {
      for (const sub of ['ana', 'ben', 'cam']) await says(sub, [tuesdays('18:00', '20:00')])
      for (const sub of ['dee', 'eli', 'fay']) await says(sub, [tuesdays('18:00', '20:00')], { purposes: ['volunteering'] })
      const everybody = ['ana', 'ben', 'cam', 'dee', 'eli', 'fay']
      expect(await asks(everybody)).toMatchObject({ of: 6, answered: 3 })
      expect(await asks(everybody, { purpose: 'WorkDay' })).toMatchObject({ of: 6, answered: 6 })
    })
  })

  describe('says nothing of one person', () => {
    beforeEach(async () => {
      for (const sub of ['ana', 'ben', 'cam', 'dee']) await says(sub, [tuesdays('18:00', '20:00')])
    })

    it('to whoever asks again with one more: they are told what they were', async () => {
      const before = await asks(['ana', 'ben', 'cam'])
      expect(freeAt(before, 'tuesday', '18:00')).toBe(3)
      const after = await asks(['ana', 'ben', 'cam', 'dee'])
      expect(after).toEqual({ ...before, of: 4 })
      // Nor for another length, or between other times.
      expect(freeAt(await asks(['ana', 'ben', 'cam', 'dee'], { minutes: 30, from: '19:00', to: '20:00' }), 'tuesday', '19:30')).toBe(3)
      expect((await database.pool.query('select answered, map is not null as counted, told_as is not null as again from members_availability_questions order by asked_at')).rows).toEqual([
        { answered: 3, counted: true, again: false },
        { answered: 3, counted: false, again: true },
        { answered: 3, counted: false, again: true },
      ])
    })

    it('nor with one fewer: that would count somebody who is not among them', async () => {
      await asks(['ana', 'ben', 'cam', 'dee'])
      // It isn't said how many of them have, either: beside the first, that is whether dee has.
      expect(await asks(['ana', 'ben', 'cam'])).toEqual({ of: 3, answered: 0, reason: 'TooAlike', slots: [], suggested: [] })
      expect((await asks(['ana', 'ben', 'cam', 'dee'])).answered).toBe(4)
    })

    it('nor as one of them says it, says something else, or takes it back', async () => {
      const everybody = ['ana', 'ben', 'cam', 'dee', 'eli', 'fay', 'gus']
      const before = await asks(everybody)
      await says('eli', [tuesdays('09:00', '10:00')])
      expect(await asks(everybody)).toEqual(before)
      await says('ana', [tuesdays('09:00', '10:00')])
      expect(await asks(everybody)).toEqual(before)
      // Three who are different make a count of its own.
      await app.kept.forgetAvailability(TENANT, 'ben')
      const after = await asks(everybody)
      expect(after.answered).toBe(4)
      expect([freeAt(after, 'tuesday', '09:00'), freeAt(after, 'tuesday', '18:00')]).toEqual([2, 2])
    })

    it('nor to another service, or for something else', async () => {
      await asks(['ana', 'ben', 'cam', 'dee'])
      const response = await reviewed({ accounts: ['ana', 'ben', 'cam'], purpose: 'WorkDay' }, { by: 'procedure' })
      expect((await response.json()).status.reason).toBe('TooAlike')
    })

    describe('whose times for volunteering are other ones', () => {
      const everybody = ['ana', 'ben', 'cam', 'dee']
      const [evenings, mornings] = [[tuesdays('18:00', '20:00')], [tuesdays('08:00', '10:00')]]
      const differs = (sub: string, more: Partial<Said> = {}) => says(sub, evenings, { volunteering: { usual: [], times: mornings }, ...more })

      it('as nobody’s are: one count for both', async () => {
        const forMeetings = await asks(everybody)
        expect(await asks(everybody, { purpose: 'WorkDay' })).toEqual(forMeetings)
        expect((await database.pool.query('select map is not null as counted from members_availability_questions order by asked_at')).rows).toEqual([{ counted: true }, { counted: false }])
      })

      it.each([1, 2])('as those of %i are: the count that there is goes on being told', async (many) => {
        for (const sub of everybody.slice(0, many)) await differs(sub)
        const forMeetings = await asks(everybody)
        expect(freeAt(forMeetings, 'tuesday', '18:00')).toBe(4)
        expect(await asks(everybody, { purpose: 'WorkDay' })).toEqual(forMeetings)
        // And the other way around, once that one is over.
        await later(8)
        const forWorkDays = await asks(everybody, { purpose: 'WorkDay' })
        expect([freeAt(forWorkDays, 'tuesday', '08:00'), freeAt(forWorkDays, 'tuesday', '18:00')]).toEqual([many, 4 - many])
        expect(await asks(everybody)).toEqual(forWorkDays)
      })

      it('as those of three are: a count for each', async () => {
        for (const sub of ['ana', 'ben', 'cam']) await differs(sub)
        expect(freeAt(await asks(everybody), 'tuesday', '18:00')).toBe(4)
        const forWorkDays = await asks(everybody, { purpose: 'WorkDay' })
        expect([freeAt(forWorkDays, 'tuesday', '08:00'), freeAt(forWorkDays, 'tuesday', '18:00')]).toEqual([3, 1])
        // Each holds, whichever is asked for next.
        expect(freeAt(await asks(everybody), 'tuesday', '18:00')).toBe(4)
        expect(freeAt(await asks(everybody, { purpose: 'WorkDay' }), 'tuesday', '08:00')).toBe(3)
      })

      it('where some come to only one of the two', async () => {
        await differs('ana')
        await says('ben', evenings, { purposes: ['meetings'] })
        await says('cam', mornings, { purposes: ['volunteering'] })
        expect(await asks(everybody)).toMatchObject({ of: 4, answered: 3 })
        // Without ben, with cam, and ana's others: three of them are not as they were for meetings.
        const forWorkDays = await asks(everybody, { purpose: 'WorkDay' })
        expect(forWorkDays).toMatchObject({ of: 4, answered: 3 })
        expect([freeAt(forWorkDays, 'tuesday', '08:00'), freeAt(forWorkDays, 'tuesday', '18:00')]).toEqual([2, 1])
      })

      it('and who says no to one of the two is one person more or fewer', async () => {
        await says('ana', evenings, { purposes: ['meetings'] })
        const forMeetings = await asks(everybody)
        expect(await asks(everybody, { purpose: 'WorkDay' })).toEqual(forMeetings)
      })

      it('nor as several say what they said before, for something else or in the other place', async () => {
        for (const sub of everybody) await differs(sub)
        const [forMeetings, forWorkDays] = [await asks(everybody), await asks(everybody, { purpose: 'WorkDay' })]
        // Their times are those they had, whatever they are for, and dee alone has new ones.
        for (const sub of ['ana', 'ben', 'cam']) await says(sub, evenings, { purposes: ['meetings'], volunteering: { usual: [], times: mornings } })
        await says('dee', [tuesdays('12:00', '14:00')])
        expect(await asks(everybody)).toEqual(forMeetings)
        for (const sub of ['ana', 'ben', 'cam']) await says(sub, mornings, { volunteering: { usual: [], times: evenings } })
        expect(await asks(everybody)).toEqual(forWorkDays)
      })
    })

    it('to whoever puts three maps together, of which no two are alike', async () => {
      for (const sub of ['eli', 'fay', 'gus', 'hal']) await says(sub, [tuesdays('09:00', '12:00')])
      expect((await asks(['ana', 'ben', 'cam'])).answered).toBe(3)
      expect((await asks(['ana', 'dee', 'eli'])).answered).toBe(3)
      // Both of those less this one would be what ana said, twice over.
      expect(await asks(['ben', 'cam', 'dee', 'eli'])).toEqual({ of: 4, answered: 0, reason: 'TooAlike', slots: [], suggested: [] })
      // With one of the two among those asked about, that one is told again: the nearer.
      expect(await asks(['ana', 'ben', 'cam', 'dee', 'eli'])).toMatchObject({ of: 5, answered: 3 })
      expect((await asks(['dee', 'eli', 'fay', 'gus', 'hal'])).answered).toBe(5)
    })

    it('as somebody says the same again, however they say it: that is no other answer', async () => {
      await asks(['ana', 'ben', 'cam', 'dee'])
      for (const sub of ['ben', 'cam']) {
        await app.kept.forgetAvailability(TENANT, sub)
        await says(sub, [tuesdays('18:00', '19:00'), tuesdays('19:00', '20:00')])
      }
      // By when they said it there would be five answers between the two, and only one person is.
      expect((await asks(['ana', 'ben', 'cam'])).reason).toBe('TooAlike')
    })

    it('though the secret changes that their answers are marked with', async () => {
      const again = async (env: Record<string, string>) => {
        for (const [name, value] of Object.entries(env)) vi.stubEnv(name, value)
        vi.resetModules()
        app = { ...(await import('@fairgarden/members/lib/availability-reviews')), kept: await import('@fairgarden/members/lib/availability'), db: await import('@fairgarden/members/lib/db') }
      }
      const marked = async () => (await database.pool.query('select counted from members_availability_questions where map is not null')).rows.map(({ counted }) => counted as Record<string, string>)
      const before = await asks(['ana', 'ben', 'cam', 'dee'])
      const [first] = await marked()
      // There is nothing in them to read, and nothing of one is in another’s.
      expect(new Set([...Object.keys(first), ...Object.values(first)]).size).toBe(8)
      expect(JSON.stringify(first)).not.toMatch(/ana|ben|cam|dee|18|20:00/)

      await again({ FG_MEMBERS_SECRET: 'the-next-one a-test-secret' })
      expect(await asks(['ana', 'ben', 'cam', 'dee'])).toEqual(before)
      expect((await asks(['ana', 'ben', 'cam'])).reason).toBe('TooAlike')
      // Marked with the new one from then on, so nothing is lost as the old one goes.
      const [second] = await marked()
      expect(Object.keys(second).filter((mark) => mark in first)).toEqual([])
      await again({ FG_MEMBERS_SECRET: 'the-next-one' })
      expect(await asks(['ana', 'ben', 'cam', 'dee'])).toEqual(before)

      // One that was never in use beside the last can tell nothing of what there is, and so nothing new is told until that is over.
      await again({ FG_MEMBERS_SECRET: 'one-that-nobody-knew-of' })
      for (const sub of ['eli', 'fay', 'gus']) await says(sub, [tuesdays('18:00', '20:00')])
      expect((await asks(['eli', 'fay', 'gus'])).reason).toBe('TooAlike')
      await later(8)
      expect((await asks(['eli', 'fay', 'gus'])).answered).toBe(3)
    })

    it('whatever is asked, and whatever is changed in between: no sum of what was told is of fewer than three', async () => {
      let seed = 41
      const random = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648
      const any = <T,>(list: readonly T[]): T => list[Math.floor(random() * list.length)]
      const people = ['ana', 'ben', 'cam', 'dee', 'eli', 'fay', 'gus', 'hal']
      const [forMeetings, forWorkDays] = [new Map<string, string>(), new Map<string, string>()]
      const change = async (sub: string) => {
        if (random() < 0.15) {
          await app.kept.forgetAvailability(TENANT, sub)
          for (const of of [forMeetings, forWorkDays]) of.delete(sub)
          return
        }
        const [first, second] = [any(['09:00', '14:00', '18:00']), random() < 0.3 ? any(['10:00', '15:00']) : undefined]
        const evening = (from: string) => [tuesdays(from, `${Number(from.slice(0, 2)) + 2}:00`)]
        const purposes = any([['meetings', 'volunteering'], ['meetings', 'volunteering'], ['meetings'], ['volunteering']] as const)
        await says(sub, evening(first), { purposes: [...purposes], ...(second ? { volunteering: { usual: [], times: evening(second) } } : {}) })
        for (const [of, purpose, said] of [[forMeetings, 'meetings', first], [forWorkDays, 'volunteering', second ?? first]] as const) {
          if ((purposes as readonly string[]).includes(purpose)) of.set(sub, said)
          else of.delete(sub)
        }
      }
      for (const sub of people) await change(sub)
      const outcomes = { counted: 0, again: 0, TooFew: 0, TooAlike: 0 }
      for (let round = 0; round < 12; round += 1) {
        const told = new Map<string, Map<string, string>>()
        for (let nth = 0; nth < 25; nth += 1) {
          if (random() < 0.5) await change(any(people))
          const [accounts, isWork] = [people.filter(() => random() < 0.7), random() < 0.3]
          const answer = await asks(accounts, isWork ? { purpose: 'WorkDay' } : {})
          const of = new Map([...(isWork ? forWorkDays : forMeetings)].filter(([sub]) => accounts.includes(sub)))
          if (answer.countedAt === undefined) outcomes[answer.reason as 'TooFew'] += 1
          else if (told.has(answer.countedAt)) outcomes.again += 1
          else {
            told.set(answer.countedAt, of)
            outcomes.counted += 1
            expect(answer.answered).toBe(of.size)
          }
        }
        expect(workedOut([...told.values()]), `round ${round}`).toBeUndefined()
        await later(8)
      }
      // Each of those came up.
      expect(Math.min(...Object.values(outcomes)), JSON.stringify(outcomes)).toBeGreaterThan(5)
    }, 60_000)

    it('for a week', async () => {
      await asks(['ana', 'ben', 'cam'])
      await later(8)
      expect((await asks(['ana', 'ben', 'cam', 'dee'])).answered).toBe(4)
    })

    it('and of other people it is counted at once', async () => {
      for (const sub of ['eli', 'fay', 'gus']) await says(sub, [tuesdays('18:00', '20:00')])
      await asks(['ana', 'ben', 'cam'])
      expect((await asks(['ana', 'ben', 'cam', 'eli', 'fay', 'gus'])).answered).toBe(6)
    })
  })

  describe('is written down', () => {
    it('with who asked, what for, and whom it was about', async () => {
      for (const sub of ['ana', 'ben']) await says(sub, [tuesdays('18:00', '20:00')])
      await asks(['ana', 'ben', 'cam', 'away', 'nobody'], { minutes: 90 })
      expect((await database.pool.query('select service, purpose, minutes, "of", answered from members_availability_questions')).rows).toEqual([{ service: 'meetings', purpose: 'meetings', minutes: 90, of: 3, answered: 2 }])
      expect((await database.pool.query('select sub from members_availability_asked_about order by sub')).rows.map(({ sub }) => sub)).toEqual(['ana', 'ben', 'cam'])
    })

    it('for as long as decisions are, and its count for as long as it holds', async () => {
      for (const sub of ['ana', 'ben', 'cam']) await says(sub, [tuesdays('18:00', '20:00')])
      await asks(['ana', 'ben', 'cam'])
      const left = async () => (await database.pool.query('select map is not null as counted from members_availability_questions')).rows
      await app.kept.forgetOldQuestions(await app.db.db(), 90)
      expect(await left()).toEqual([{ counted: true }])
      await later(8)
      await app.kept.forgetOldQuestions(await app.db.db(), 90)
      expect(await left()).toEqual([{ counted: false }])
      await later(90)
      await app.kept.forgetOldQuestions(await app.db.db(), 90)
      expect(await left()).toEqual([])
      expect((await database.pool.query('select * from members_availability_asked_about')).rows).toEqual([])
    })
  })

  describe('is asked', () => {
    const accounts = ['ana', 'ben', 'cam']

    it.each<[string, Asked & { by?: string }, number]>([
      ['by meetings', {}, 200],
      ['by procedure', { by: 'procedure' }, 200],
      ['by another service of the site, which it is not for', { by: 'delivery' }, 403],
      ['by one that says it is another', { by: 'delivery', iss: SERVICES.meetings }, 401],
      ['by one that is none of the site’s', { iss: 'https://elsewhere.example/meetings' }, 401],
      ['of another site', { aud: 'https://oak.example' }, 401],
      ['with a token for something else', { typ: 'fg-roster+jwt' }, 401],
      ['with one for other words', { signs: '{}' }, 401],
      ['with an old one', { iat: Math.floor(Date.now() / 1000) - 300 }, 401],
    ])('%s', async (_, as, status) => {
      expect((await reviewed({ accounts }, as)).status).toBe(status)
    })

    it('with a token at all, and on a site there is', async () => {
      const bare = () => new Request(`https://${TENANT}/api/v1alpha1/availabilityreviews`, { method: 'POST', body: '{}', headers: { host: TENANT } })
      expect((await app.reviewAvailability(bare(), `host~${TENANT}`)).status).toBe(401)
      expect((await app.reviewAvailability(bare(), 'nowhere')).status).toBe(404)
    })

    it.each<[string, Record<string, unknown>]>([
      ['spec.purpose', { purpose: 'Dinner' }],
      ['spec.accounts', { accounts: 'ana' }],
      ['spec.accounts', { accounts: [''] }],
      ['spec.minutes', { minutes: 0 }],
      ['spec.minutes', { minutes: 481 }],
      ['spec.minutes', { minutes: '60' }],
      ['spec.from', { from: '22:00', to: '08:00' }],
      ['spec.from', { from: '8am' }],
      ['spec.names', { names: true }],
      ['spec.accounts.0 has a character that no text has', { accounts: ['ana\0'] }],
    ])('for what it knows: %s', async (about, more) => {
      const response = await reviewed({ accounts, ...more })
      expect(response.status).toBe(422)
      expect((await response.json()).message).toContain(about)
    })
  })
})

describe('the services of a site', () => {
  const at = async (env: Record<string, string>, tenant = TENANT) => {
    vi.resetModules()
    for (const [name, value] of Object.entries({ FG_MEMBERS_ID_URL: 'https://{tenant}/id', FG_MEMBERS_PROCEDURE_URL: '', FG_TENANT: '', FG_MEMBERS_URL: '', VERCEL_ENV: '', MONOLITH_APPS: '{}', ...env })) vi.stubEnv(name, value)
    const [{ servicesOf }, { resolveSite }] = await Promise.all([import('@fairgarden/members/lib/services'), import('@fairgarden/members/lib/site')])
    return servicesOf(resolveSite(`host~${tenant}`, new Headers({ host: tenant }))!, env)
  }
  afterEach(() => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  it('are those a monolith mounts beside it that sign in with the id service', async () => {
    const apps = {
      '@fairgarden/id': { mount: '/id', tenant: true },
      '@fairgarden/members': { mount: '/members', tenant: true, fairgarden: { idClient: { clientId: 'members' } } },
      '@fairgarden/meetings': { mount: '/m', tenant: true, fairgarden: { idClient: { clientId: 'meetings' } } },
      '@fairgarden/procedure': { mount: '/procedure', tenant: true, fairgarden: { idClient: {} } },
      '@fairgarden/docs': { mount: '/docs' },
    }
    expect(await at({ MONOLITH_APPS: JSON.stringify(apps) })).toEqual([
      { name: 'meetings', url: `https://${TENANT}/m` },
      { name: 'procedure', url: `https://${TENANT}/procedure` },
    ])
  })

  it('are those that its environment names, each at its own address for the site', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => {})
    expect(await at({ FG_MEMBERS_SERVICE_MEETINGS_URL: 'https://meetings.{tenant}/', FG_MEMBERS_PROCEDURE_URL: 'https://procedures.{tenant}', FG_MEMBERS_SERVICE_TOOL_SHED_URL: 'tools' })).toEqual([
      { name: 'procedure', url: `https://procedures.${TENANT}` },
      { name: 'meetings', url: `https://meetings.${TENANT}` },
    ])
    expect(warned).toHaveBeenCalledWith(expect.stringContaining('FG_MEMBERS_SERVICE_TOOL_SHED_URL'))
  })
})
