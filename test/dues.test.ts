import { randomBytes } from 'node:crypto'
import { cpSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { and, eq, sql } from 'drizzle-orm'
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest'
import { amountsOf, firstDue, keptAs, monthsNamed, nextDue, paidOf, partsOf, spanOf, standingOf, standOf, wayFor, waysIn, type KeptWay, type Standing, type Told, type Way } from '@fairgarden/members/lib/dues-ways'
import { amountIn, asWords, currencyIn, duesIn, moneyIn, readAs, readingsIn, sumsOf, type WrittenDues } from '@fairgarden/members/lib/dues-written'
import { yearNow } from '@fairgarden/members/lib/hours-written'
import { isClear } from '@fairgarden/members/lib/names'
import { rolesFrom, rolesWritten, rolesWrong } from '@fairgarden/members/lib/roles'
import { ROOT, useDatabase } from './helpers/database'
import { hasOpa, organization } from './helpers/organization'

const TENANT = 'one.test'
const YEAR = yearNow()
/** The month it is, January as 1: see `test/helpers/clock.ts`. */
const MONTH = new Date().getUTCMonth() + 1
/** The months that are over, as January is from February on. */
const OVER = Array.from({ length: MONTH - 1 }, (_, at) => at + 1)
const paid: WrittenDues = { months: null, state: 'paid', amount: '$20', thousandths: 20_000, currency: 'USD', day: `${YEAR}-01-01`, how: 'check 1042' }
const nothing: WrittenDues = { months: null, state: 'none', amount: null, thousandths: null, currency: null, day: null, how: null }

/** Ways as the documents have them, for $20 a year. */
const at20 = (ways: Way[]): KeptWay[] => ways.map((way) => keptAs(way, { yearly: 20_000, currency: 'USD' }))
const [YEARLY, MONTHLY, SEASON] = at20(waysIn({ yearly: { every: 1, unit: 'year', months: ['march'] }, monthly: { every: 1, unit: 'month' }, season: { every: 1, unit: 'month', months: ['april', 'may', 'june', 'july', 'august', 'september', 'october'] } }))

const signsInAgain = vi.fn(async (_tx: unknown, _tenant: string, _sub: string) => {})

/** What a deployment goes by, as the modules it is loaded with have it: none, or the garden's documents of the browser tests. */
const load = async (env: Record<string, string> = {}) => {
  vi.resetModules()
  for (const key of Object.keys(process.env)) if (key.startsWith('FG_POLICY_')) delete process.env[key]
  Object.assign(process.env, env.FG_POLICY_BUNDLE ? {} : { FG_POLICY_BUNDLE: 'none' }, env)
  process.env.FG_MEMBERS_ID_URL ??= 'https://{tenant}/id'
  // Whether their sessions elsewhere are ended is what is looked at: how, has a test of its own in advisors.test.ts.
  vi.doMock('@fairgarden/members/lib/signals', () => ({ signsInAgain }))
  const { resolveSite } = await import('@fairgarden/members/lib/site')
  const [policy, dues, membership, reminders, members, schema, { db }] = await Promise.all([
    import('@fairgarden/members/lib/policy'),
    import('@fairgarden/members/lib/dues'),
    import('@fairgarden/members/lib/membership'),
    import('@fairgarden/members/lib/reminders'),
    import('@fairgarden/members/lib/members'),
    import('@fairgarden/members/lib/schema'),
    import('@fairgarden/members/lib/db'),
  ])
  return { site: resolveSite(`host~${TENANT}`, new Headers({ host: TENANT }))!, policy, dues, membership, reminders, members, schema, database: await db() }
}
const garden = (more: (documents: string) => void = () => {}) =>
  organization((documents) => {
    cpSync(path.join(ROOT, 'e2e/documents'), documents, { recursive: true })
    more(documents)
  })
/** The same documents, with other words in one of them. */
const saying = (documents: string, folder: string, from: string, to: string) => {
  for (const file of readdirSync(path.join(documents, folder)).filter((name) => name.endsWith('.rego'))) {
    const at = path.join(documents, folder, file)
    writeFileSync(at, readFileSync(at, 'utf8').replaceAll(from, to))
  }
}

/**
 * A parent organization that has a say in everything the garden has: the
 * license that a garden pays a land trust for is in its documents under dues
 * as well. Its ids have hyphens, which the two ways that a package is named
 * write differently.
 */
const landTrust = (parent: string) => {
  writeFileSync(path.join(parent, '.manifest'), JSON.stringify({ metadata: { organization: 'Example Land Trust' }, roots: ['handbook/land-trust'] }))
  for (const folder of readdirSync(path.join(ROOT, 'e2e/documents')).filter((name) => !['member-list', 'a-members-share', 'this-months-share'].includes(name))) {
    mkdirSync(path.join(parent, `the-${folder}`))
    const [file] = readdirSync(path.join(ROOT, 'e2e/documents', folder))
    const words = readFileSync(path.join(ROOT, 'e2e/documents', folder, file), 'utf8')
    writeFileSync(
      path.join(parent, `the-${folder}`, `the-${folder}.rego`),
      words
        .replace(/package handbook\["maple-street-community-garden"\]\.policies\["([^"]+)"\]/, 'package handbook["land-trust"].policies["the-$1-of-the-license"]')
        .replace(/package handbook\["maple-street-community-garden"\]\.positions\.(\S+)/, 'package handbook["land-trust"].positions["the-$1"]')
        // It binds whoever follows it: what its documents answer of itself alone is nobody else's.
        .replace(/#   standard: .+\n/, '$&#   binds_followers: true\n')
        .replaceAll('Treasurer', 'Trustee')
        .replace(/("(?:statement|reason|label)": "|reason: "|label: |:= ")(?=[A-Zahmits])/g, '$1By license, ')
        .replaceAll('"amount": 20', '"amount": 100')
    )
  }
}

describe('an amount', () => {
  it('is money where it reads as so much of a currency, in any of them, and words where it does not', () => {
    expect(amountIn('$20')).toEqual({ thousandths: 20_000, currency: 'USD' })
    expect(amountIn('1.234,50 €')).toEqual({ thousandths: 1_234_500, currency: 'EUR' })
    expect(amountIn('¥3,000')).toEqual({ thousandths: 3_000_000, currency: 'JPY' })
    expect(amountIn('GBP 7.5')).toEqual({ thousandths: 7_500, currency: 'GBP' })
    expect(amountIn('২০ ৳')).toEqual({ thousandths: 20_000, currency: 'BDT' })
    // A number alone is of what the documents count in, where they say.
    expect([amountIn('20'), amountIn('20', 'EUR')]).toEqual([{ thousandths: 20_000, currency: null }, { thousandths: 20_000, currency: 'EUR' }])
    for (const words of ['two mornings of digging', '20 bags', 'about $20', '$20 and a cake', '20 XQQ', '1,2,3', '-5', '', '$']) expect(amountIn(words), words).toBeUndefined()
  })

  it('is of the currency that a sign or a name beside it says', () => {
    const of = (written: string, currency = 'USD', locale = 'en') => amountIn(written, currency, locale)?.currency
    expect(['20 dollars', 'US$20', 'US$ 20', '$20 USD', '$20 CAD', 'C$ 20', 'MX$20', 'R$ 20', '20 usd', 'NZ$20'].map((written) => of(written))).toEqual(['USD', 'USD', 'USD', 'USD', 'CAD', 'CAD', 'MXN', 'BRL', 'USD', 'NZD'])
    expect([of('20 dollars', 'CAD'), of('30', 'BRL'), of('30 reais', 'BRL', 'es'), of('20 euros', 'EUR', 'fr'), of('20 złotych', 'PLN', 'pl')]).toEqual(['CAD', 'BRL', undefined, 'EUR', 'PLN'])
  })

  it('that can be read in more than one way is not guessed', () => {
    const each = (written: string, currency: string | null = 'USD', locale = 'en') => {
      const { each: all, isSure } = readingsIn(written, currency, locale)
      return isSure ? 'sure' : all.map((one) => moneyIn('en', one))
    }
    expect([each('0.500'), each('12 12'), each('20 all'), each('$30', 'BRL'), each('20 pounds'), each('20 eur')]).toEqual([['$0.50', '$500'], ['$12.12', '$1,212'], ['$20', 'ALL\u00a020'], ['R$30', '$30'], ['£20'], ['$20', '€20']])
    // Three digits after a mark are thousands in one language, and thousandths in another: as the page's has it.
    expect([each('1,234'), each('1.234'), each('1.234', 'EUR', 'de'), each('1,234', 'EUR', 'de'), each('1,234,567'), each('1 234', 'EUR', 'fr')]).toEqual(['sure', ['$1.23', '$1,234'], 'sure', ['€1.23', '€1,234'], 'sure', 'sure'])
    expect(each('two mornings')).toEqual([])
  })

  it('is written as the language has it, and summed with its own currency alone', () => {
    expect(moneyIn('en', { thousandths: 20_000, currency: 'USD' })).toBe('$20')
    expect(moneyIn('en', { thousandths: 7_500, currency: 'USD' })).toBe('$7.50')
    expect(moneyIn('de', { thousandths: 1_234_500, currency: 'EUR' })).toBe('1.234,50\u00a0€')
    expect(moneyIn('en', { thousandths: 3_000_000, currency: 'JPY' })).toBe('¥3,000')
    // The sign alone is of US dollars: others say whose they are.
    expect(['BRL', 'CAD', 'MXN'].map((currency) => moneyIn('en', { thousandths: 30_000, currency }))).toEqual(['R$30', 'CA$30', 'MX$30'])
    expect(sumsOf([{ thousandths: 20_000, currency: 'USD' }, { thousandths: 5_000, currency: 'EUR' }, { thousandths: 500, currency: 'USD' }])).toEqual([{ currency: 'USD', thousandths: 20_500 }, { currency: 'EUR', thousandths: 5_000 }])
  })

  it('is in the one currency that the documents have it in', () => {
    expect([currencyIn('Dues are $20 a year, or $10 for half of one.'), currencyIn('Der Beitrag ist 20 € im Jahr.'), currencyIn('Dues are $20, or 20 €.'), currencyIn('Dues are two mornings.')]).toEqual(['USD', 'EUR', null, null])
    expect(['A contribuição é R$ 30 por ano.', 'Dues are C$30 a year.', 'La cuota es de MX$ 200.', 'Dues are US$20 a year, or $20 USD.', 'Dues are $20 CAD.'].map(currencyIn)).toEqual(['BRL', 'CAD', 'MXN', 'USD', 'CAD'])
  })
})

describe('what somebody writes of dues', () => {
  const latest = '2026-05-10T12:00'
  it('is read, or what is wrong with it is said', () => {
    expect(duesIn({ for: [], state: 'paid', amount: ' 20 ', day: '2026-05-09', how: 'check 1042' }, latest, 'USD')).toEqual({ dues: { months: null, state: 'paid', amount: '20', thousandths: 20_000, currency: 'USD', day: '2026-05-09', how: 'check 1042' } })
    expect(duesIn({ for: [], state: 'arranged', amount: 'two mornings', day: '', how: '' }, latest, 'USD')).toEqual({ dues: { months: null, state: 'arranged', amount: 'two mornings', thousandths: null, currency: null, day: null, how: null } })
    expect(duesIn({ for: [], state: '', amount: 'x'.repeat(61), day: '2026-05-11', how: 'y'.repeat(121) }, latest, null)).toEqual({ wrong: { state: 'missing', amount: 'too-long', day: 'future', how: 'too-long' } })
    expect([duesIn({ for: [], state: 'paid', amount: '', day: '2026-02-30', how: '' }, latest, null), duesIn({ for: [], state: 'paid', amount: '', day: '1999-12-31', how: '' }, latest, null)]).toEqual([{ wrong: { day: 'unread' } }, { wrong: { day: 'long-ago' } }])
  })

  it('has an amount asked about that can be read in more than one way, until they say which', () => {
    const typed = { for: [], state: 'paid', amount: '0.500', day: '', how: '' }
    const asked = duesIn(typed, latest, 'USD')
    expect(asked).toEqual({ wrong: { amount: 'unsure' }, readings: [{ thousandths: 500, currency: 'USD' }, { thousandths: 500_000, currency: 'USD' }] })
    const of = (meant: string, amount = typed.amount) => duesIn({ ...typed, amount, meant }, latest, 'USD')
    expect(of(readAs({ thousandths: 500_000, currency: 'USD' }))).toMatchObject({ dues: { amount: '0.500', thousandths: 500_000 } })
    expect(of(asWords('0.500'))).toMatchObject({ dues: { amount: '0.500', thousandths: null, currency: null } })
    // What was said of one amount is not said of another.
    expect([of(asWords('0.500'), '0.700'), of('anything')]).toMatchObject([{ wrong: { amount: 'unsure' } }, { wrong: { amount: 'unsure' } }])
  })

  it('is for the months that were picked, or the whole year, where there are parts', () => {
    const typed = { state: 'paid', amount: '', day: '', how: '' }
    const of = (chosen: string[], parts?: number[]) => duesIn({ ...typed, for: chosen }, latest, null, parts)
    expect([of(['5', '4'], [4, 5, 6]), of(['4', 'year'], [4, 5]), of(['4'])].map((one) => ('dues' in one ? one.dues.months : one.wrong))).toEqual([[4, 5], null, null])
    expect([of([], [4, 5]), of(['7'], [4, 5])]).toEqual([{ wrong: { for: 'missing' } }, { wrong: { for: 'missing' } }])
  })
})

/** Of nobody who joined lately, in a year with no ways to pay but all at once. */
const none = { words: 'Dues are $20 a year.', payment: null, yearly: 20_000, currency: 'USD', ways: [], collected: [], afterJoining: [], prorated: [], relief: null }

describe('the ways there are to pay', () => {
  const season = ['april', 'may', 'june', 'july', 'august', 'september', 'october']
  const terms = { yearly: { every: 1, unit: 'year', months: ['march'] }, monthly: { every: 1, unit: 'month' }, season: { every: 1, unit: 'month', months: season }, 'season-amount': 12.5 }

  it('are read by their shape and not by their name, and what can’t be read is none', () => {
    expect(waysIn(terms).map(({ id, isWhole, months, amount }) => [id, isWhole, months.length, amount])).toEqual([['yearly', true, 1, null], ['monthly', false, 12, null], ['season', false, 7, 12_500]])
    const months = (value: unknown) => waysIn({ theirs: value })[0]?.months
    // A quarter without months ends in March, June, September and December; with months, it is in those.
    expect([months({ every: 3, unit: 'month' }), months({ every: 3, unit: 'month', months: ['january', 'april', 'july', 'october'] }), months({ every: 3, unit: 'month', months: season })]).toEqual([[3, 6, 9, 12], [1, 4, 7, 10], [4, 7, 10]])
    expect([months({ every: 1, unit: 'year' }), months({ every: 1, unit: 'year', months: ['september', 'march'] })]).toEqual([[], [3, 9]])
    for (const other of [{ every: 1, unit: 'week' }, { every: 10, unit: 'day' }, { every: 2, unit: 'year' }, { every: 5, unit: 'month' }, { every: 0, unit: 'month' }, { every: 1, unit: 'month', months: [] }, { every: 1, unit: 'month', months: ['spring'] }, 'monthly', 12, null]) expect(waysIn({ other })).toEqual([])
  })

  it('are one that was picked, the only one, or all at once', () => {
    const ways = [YEARLY, MONTHLY, SEASON]
    expect([wayFor(ways, SEASON), wayFor(ways, null), wayFor([MONTHLY, SEASON], null), wayFor([MONTHLY], null)]).toEqual([SEASON, YEARLY, undefined, MONTHLY])
  })

  it('are the one that somebody was on, whatever the documents offer by now', () => {
    expect(wayFor([YEARLY], SEASON)).toBe(SEASON)
    const on = (state: Told['state'], months: number[] | null, way: KeptWay | null, nth: number): Told => ({ nth, state, months, way })
    expect(wayFor([YEARLY], null, [on('paid', [4], SEASON, 1)])).toBe(SEASON)
    // By the last that counts: neither one that was taken back, nor one recorded with no way.
    expect(wayFor([YEARLY], null, [on('paid', [4], SEASON, 1), on('paid', [5], MONTHLY, 2), on('none', [5], MONTHLY, 3)])).toBe(SEASON)
    expect(wayFor([YEARLY], null, [on('paid', [4], SEASON, 1), on('none', [4], SEASON, 2)])).toBe(YEARLY)
    expect(wayFor([], null, [on('paid', null, null, 1)])).toBeUndefined()
  })

  it('are from one month to another, over the new year as well', () => {
    expect([spanOf([4, 5, 6, 7]), spanOf([1, 2, 11, 12]), spanOf([3, 6, 9, 12]), spanOf([4, 5])]).toEqual([{ from: 4, to: 7 }, { from: 11, to: 2 }, undefined, undefined])
    expect([monthsNamed('en', [4, 5, 6]), monthsNamed('es', [3, 9], 'disjunction')]).toEqual(['April, May, and June', 'marzo o septiembre'])
  })

  it('have parts that come to the year to the cent, or to what the documents say', () => {
    const [, monthly, seasonal] = waysIn(terms)
    const of = (way: typeof monthly, yearly: number | null, currency: string | null, parts = way.months) => amountsOf(keptAs(way, { yearly, currency }), parts).map((one) => one?.thousandths ?? null)
    for (const [yearly, currency, each, last] of [[20_000, 'USD', 1_660, 1_740], [60_000, 'EUR', 5_000, 5_000], [100_000, 'JPY', 8_000, 12_000], [50, 'USD', 0, 50]] as const) {
      const amounts = of(monthly, yearly, currency)
      expect([amounts[0], amounts.at(-1), amounts.reduce<number>((one, other) => one + (other ?? 0), 0)]).toEqual([each, last, yearly])
    }
    expect(of(seasonal, 20_000, 'USD')).toEqual(Array(7).fill(12_500))
    // Of a newcomer nothing is divided, and what a part comes to by the documents is what it is.
    expect([of(monthly, 20_000, 'USD', [11, 12]), of(seasonal, null, 'USD', [10]), of(monthly, null, 'USD', [1])]).toEqual([[null, null], [12_500], [null]])
  })
})

describe('how somebody stands', () => {
  const [yearly, monthly, season] = at20(waysIn({ yearly: { every: 1, unit: 'year', months: ['march'] }, monthly: { every: 1, unit: 'month' }, season: { every: 1, unit: 'month', months: ['april', 'may', 'june', 'july'] } }))
  const ways = [yearly, monthly, season]
  const told = (...said: [WrittenDues['state'], number[] | null, KeptWay?][]): Told[] => said.map(([state, months, way], index) => ({ nth: index + 1, state, months, ...(way ? { way } : {}) }))
  const stand = (records: Told[], more: Partial<Standing> = {}) => {
    const { state, done, left, next, isPaid, isUpToDate, isOpen, isUntimed, isNoneLeft } = standOf(records, { ways, way: season, year: 2026, today: '2026-06-10', joinedAt: new Date('2020-05-01'), ...more })
    return { state, done, left, next, isPaid, isUpToDate, isOpen, isUntimed, isNoneLeft }
  }

  it('by a season is paid so far with every month that is over, and behind on one only then', () => {
    expect(stand(told(['paid', [4, 5]]))).toMatchObject({ state: 'so-far', done: 2, left: [], isPaid: undefined, isUpToDate: true, isOpen: false })
    expect(stand(told(['paid', [4, 5]]), { today: '2026-07-01' })).toMatchObject({ state: 'part', left: [6], isPaid: false, isUpToDate: false, isOpen: true })
    expect(stand(told(['paid', [4]], ['paid', [5, 6, 7]]))).toMatchObject({ state: 'paid', done: 4, isPaid: true, isUpToDate: true })
    // Before the first is over nothing is due; and with nothing recorded, nobody says that they haven't paid.
    expect(stand([], { today: '2026-04-30' })).toMatchObject({ state: 'none', left: [], isUpToDate: true, isOpen: false })
    expect(stand([])).toMatchObject({ state: 'none', left: [4, 5], isPaid: undefined, isUpToDate: undefined, isOpen: true })
    expect(stand(told(['part', [4]], ['paid', [5]]))).toMatchObject({ state: 'part', done: 1, left: [4], isUpToDate: false })
    // Something else was agreed for one of them: whether that will do is for people to say.
    expect(stand(told(['paid', [4]], ['arranged', [5]]))).toMatchObject({ state: 'so-far', left: [], isUpToDate: undefined })
  })

  it('has a whole year settle every part, and gives them back once that is taken back', () => {
    const records = told(['paid', [4]], ['paid', null])
    expect(stand(records)).toMatchObject({ state: 'paid', done: 4 })
    expect(stand([...records, { nth: 3, state: 'none', months: null }])).toMatchObject({ state: 'part', done: 1, left: [5] })
    expect(stand(told(['waived', null]))).toMatchObject({ state: 'waived', isPaid: false, isUpToDate: true })
    expect(stand(told(['paid', null], ['none', [7]]))).toMatchObject({ state: 'so-far', done: 3, left: [] })
    // Some of the year, and nobody said which parts: they are behind on none.
    expect(stand(told(['part', null]))).toMatchObject({ state: 'part', left: [], isUpToDate: undefined })
  })

  it('loses nothing by paying another way', () => {
    const all = told(['paid', monthly.months.slice(0, 6), monthly], ['paid', monthly.months.slice(6), monthly])
    for (const way of ways) expect(stand(all, { way })).toMatchObject({ state: 'paid', isPaid: true })
    // The months of the season alone, at what a month of the year comes to, are not the year.
    for (const way of [yearly, monthly]) expect(stand(told(['paid', [4, 5, 6, 7]]), { way })).toMatchObject({ state: 'part' })
    expect(stand(told(['paid', [1, 2]]), { way: yearly })).toMatchObject({ state: 'part', left: [3] })
    expect(stand(told(['paid', [1, 2]]), { today: '2026-04-02' })).toMatchObject({ state: 'part', left: [], isUpToDate: true })
  })

  it('goes by when they joined, and by the time the documents give a newcomer', () => {
    expect(stand([], { joinedAt: new Date('2026-05-31T23:59:59Z') })).toMatchObject({ left: [5] })
    expect(stand([], { joinedAt: new Date('2026-05-31'), isNotDueYet: true })).toMatchObject({ left: [], isUpToDate: true, isOpen: false })
    // After the last there is no part left: nothing is due, which isn't that they paid.
    expect(stand([], { joinedAt: new Date('2026-08-01'), today: '2026-09-01' })).toMatchObject({ state: 'none', isNoneLeft: true, isPaid: undefined, isUpToDate: true, isOpen: false })
    // And who joined after the month that others pay the year in is not late for it.
    expect(stand([], { way: yearly, joinedAt: new Date('2026-05-01') })).toMatchObject({ left: [], isUpToDate: undefined })
  })

  it('all at once is as it was, and is not late before its month is over', () => {
    expect(stand([], { way: yearly, today: '2026-03-31' })).toMatchObject({ left: [], isUpToDate: true })
    expect(stand([], { way: yearly })).toMatchObject({ state: 'none', left: [3], isPaid: undefined, isUpToDate: undefined, isOpen: true })
    expect(stand(told(['part', null]), { way: yearly })).toMatchObject({ state: 'part', isPaid: false, isUpToDate: false, isOpen: true })
    // Where the documents name no month, nobody is said to be late for it.
    expect(stand(told(['part', null]), { way: undefined, ways: [] })).toMatchObject({ state: 'part', isPaid: undefined, isUpToDate: undefined, isOpen: false, isUntimed: true })
    // Whoever has yet to pick is late for none.
    expect(stand([], { way: undefined, ways: [monthly, season] })).toMatchObject({ state: 'none', left: [], isUpToDate: undefined })
    expect(partsOf(yearly, 2026, new Date())).toEqual([])
  })

  it('is as it was for whoever paid by a way that is no longer offered', () => {
    const all = told(['paid', [4, 5], season], ['paid', [6, 7], season])
    // Since the documents offer once a year alone; since they picked that, or whoever keeps the record did for them; and in the year after.
    for (const more of [{ ways: [yearly] }, { ways: [yearly], way: yearly }, { ways: [], way: yearly, today: '2027-01-05' }]) expect(stand(all, more)).toMatchObject({ state: 'paid', left: [], isPaid: true, isUpToDate: true, isOpen: false })
    // Not where a part is left of it, nor where one was taken back, nor by another way with the same name.
    expect(stand(all.slice(0, 1), { ways: [yearly], way: yearly })).toMatchObject({ state: 'part', left: [3] })
    expect(stand([...all, ...told(['none', [6]]).map((one) => ({ ...one, nth: 9 }))], { ways: [yearly], way: yearly })).toMatchObject({ state: 'part' })
    expect(stand(told(['paid', [4, 5, 6, 7], season], ['none', null, yearly]), { way: { ...season, months: [4, 5, 6, 7, 8] } })).toMatchObject({ state: 'paid', isPaid: true })
    // What was let go of all of it stays so as well.
    expect(stand(told(['waived', [4, 5, 6, 7], season]), { way: yearly })).toMatchObject({ state: 'waived', isUpToDate: true })
  })

  it('is behind on nothing before anything is due, whatever is recorded', () => {
    for (const today of ['2026-01-05', '2026-03-31']) {
      for (const records of [[], told(['part', null]), told(['arranged', null]), told(['arranged', [4]]), told(['paid', [4]])]) {
        for (const more of [{ way: yearly }, { way: season }, { way: undefined, ways: [season, yearly] }, { way: undefined, ways: [season] }]) {
          expect(stand(records, { ...more, today }), JSON.stringify([today, records, more])).toMatchObject({ left: [], isUpToDate: true, isOpen: false, isUntimed: false })
          expect(stand(records, { ...more, today }).isPaid).not.toBe(false)
        }
      }
    }
    // Once something is, an arrangement is for people to look at.
    expect(stand(told(['arranged', null]), { way: yearly, today: '2026-04-01' })).toMatchObject({ isUpToDate: undefined, isOpen: false })
  })

  it('says until when nothing is due, and that only as long as it is so', () => {
    expect([stand([], { way: yearly, today: '2026-01-05' }).next, stand([], { way: yearly, today: '2026-04-01' }).next, stand([], { today: '2026-02-01' }).next, stand([], { way: undefined, ways: [monthly, yearly], today: '2026-01-05' }).next]).toEqual([3, undefined, 4, 1])
    expect([stand(told(['paid', [4, 5]])).next, stand(told(['paid', [4]])).next, stand(told(['paid', [4, 5, 6]])).next, stand(told(['paid', null])).next]).toEqual([6, undefined, 7, undefined])
    expect([firstDue([yearly, season], 2026, '2026-01-05'), firstDue([yearly, season], 2026, '2026-04-02'), firstDue([], 2026, '2026-01-05'), firstDue([{ ...yearly, months: [] }], 2026, '2026-01-05')]).toEqual([3, undefined, undefined, undefined])
    const of = (...stands: ReturnType<typeof stand>[]) => nextDue(stands)
    const [waits, settled, late] = [stand([], { way: yearly, today: '2026-01-05' }), stand(told(['paid', null])), stand([])]
    expect([of(waits, settled), of(waits, late), of(settled), of()]).toEqual([3, undefined, undefined, undefined])
  })

  it('by a season over the new year is in two years, and each says only what is so of it', () => {
    const [winter] = at20(waysIn({ winter: { every: 1, unit: 'month', months: ['november', 'december', 'january', 'february'] } }))
    const of = (records: Told[], today: string, more: Partial<Standing> = {}) => stand(records, { ways: [winter], way: winter, today, ...more })
    expect(of([], '2026-01-20')).toMatchObject({ left: [], next: 1, isOpen: false })
    expect(of([], '2026-03-05')).toMatchObject({ left: [1, 2], isOpen: true })
    // January and February settled, nothing is due until the end of November; and not all of the year is paid.
    expect(of(told(['paid', [1, 2]]), '2026-10-31')).toMatchObject({ state: 'so-far', left: [], next: 11, isPaid: undefined, isUpToDate: true })
    expect(of(told(['paid', [1, 2]]), '2026-12-31')).toMatchObject({ state: 'part', left: [11], isPaid: false })
    expect(of(told(['paid', [1, 2]], ['paid', [11, 12]]), '2026-12-31')).toMatchObject({ state: 'paid', isPaid: true })
    // On New Year's Day the next one begins with nothing, and nobody is behind on it.
    expect(of([], '2027-01-01', { year: 2027 })).toMatchObject({ state: 'none', left: [], next: 1, isUpToDate: true, isOpen: false })
    // Whoever joined in October has the two of this year.
    expect(of(told(['paid', [11, 12]]), '2026-12-31', { joinedAt: new Date('2026-10-05') })).toMatchObject({ state: 'paid', done: 2 })
  })

  it('says that something was let go or agreed on, and not that it was paid', () => {
    expect(stand(told(['waived', [4, 5]]))).toMatchObject({ state: 'settled', done: 2, left: [] })
    expect(stand(told(['arranged', [4, 5]]), { today: '2026-07-20' })).toMatchObject({ state: 'settled', left: [6] })
    expect(stand(told(['waived', [4]], ['paid', [5]]))).toMatchObject({ state: 'so-far' })
  })

  it('counts what was paid once, though some of it was recorded anew', () => {
    const money = (thousandths: number | null, amount: string | null = 'x') => ({ thousandths, amount, currency: 'USD' })
    const first = { nth: 1, state: 'paid' as const, months: [4, 5, 6], ...money(10_000) }
    expect(paidOf([first, { nth: 2, state: 'none', months: [6], ...money(null, null) }]).map(({ thousandths }) => thousandths)).toEqual([6_670])
    expect(paidOf([first, { nth: 2, state: 'paid', months: null, ...money(20_000) }]).map(({ thousandths }) => thousandths)).toEqual([20_000])
    expect(standingOf([first, { nth: 2, state: 'paid', months: [4, 5, 6], ...money(9_000) }]).map(({ record }) => record.nth)).toEqual([2])
  })
})

describe('roles as somebody writes them', () => {
  it('are each there once, however they are written', () => {
    expect(rolesWritten(' Chair,  Head of  Compost; chair ，Caf\u0065\u0301 host')).toEqual(['Chair', 'Head of Compost', 'Café host'])
    expect(rolesFrom(['Treasurer', ' treasurer', ''])).toEqual(['Treasurer'])
  })

  it('are refused where there are too many, where one is too long, and where a letter can’t be told', () => {
    const many = Array.from({ length: 13 }, (_, at) => `Role ${at}`)
    expect([rolesWrong(many, ['Role 12'], many.slice(0, 12)), rolesWrong(many, [], many), rolesWrong(['x'.repeat(121)], ['x'.repeat(121)], []), rolesWrong(['Chair'], ['Chair'], [])]).toEqual(['too-many', undefined, 'too-long', undefined])
    // One with a Cyrillic “о”, with a space of no width, and with a letter that is only blank.
    for (const role of ['оfficer', 'offi\u200bcer', 'offi\u200ccer', 'officer\u3164', 'chаir', '\u202eofficer', 'Head of Cοmpost']) expect([role, isClear(role), rolesWrong([role], [role], [])]).toEqual([role, false, 'unclear'])
    for (const role of ['Head of Compost', 'Trésorière', 'Казначей', 'أمين الصندوق', 'می\u200cنویسد', 'কোষাধ্যক্ষ', '총무', 'IT部長', '会計係のリーダー', 'Skarbnik/Skarbniczka', '🌻 Gardener', '👩\u200d🌾 Gardener', 'Chair 2', 'O’Neill’s aide']) expect([role, isClear(role)]).toEqual([role, true])
  })
})

describe('dues, status and reminders', () => {
  useDatabase()
  let app: Awaited<ReturnType<typeof load>>
  const add = async (sub: string, roles: string[] = [], status: 'active' | 'lapsed' = 'active') => {
    const { database, schema } = app
    await database.insert(schema.members).values({ tenant: TENANT, sub, name: sub, roles, status, joinedAt: new Date('2020-01-01') })
    return (await app.members.findMember(TENANT, sub))!
  }
  const start = async (env?: Record<string, string>) => {
    app = await load(env)
    await app.database.delete(app.schema.members)
  }
  afterEach(() => vi.restoreAllMocks())

  describe('what is recorded of dues', () => {
    beforeEach(async () => start())

    it('is over what was recorded before, says who did, is of one year, and is there once however often it is sent', async () => {
      const { recordDues, duesOf, duesYears } = app.dues
      await add('ana')
      await add('tess', ['Treasurer'])
      expect(await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, state: 'part' }, 0)).toEqual({ nth: 1, is: 'done' })
      expect(await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, state: 'part' }, 0)).toEqual({ nth: 1, is: 'done' })
      expect(await recordDues(TENANT, 'tess', 'ana', YEAR, paid, 1)).toEqual({ nth: 2, is: 'done' })
      expect((await duesOf(TENANT, 'ana', YEAR)).map(({ nth, state, by }) => [nth, state, by.name])).toEqual([[2, 'paid', 'tess'], [1, 'part', 'tess']])
      expect([await duesOf(TENANT, 'ana', YEAR - 1), await duesOf('other.test', 'ana', YEAR), await duesYears(TENANT, 'ana')]).toEqual([[], [], [YEAR]])
      expect(await recordDues(TENANT, 'tess', 'nobody', YEAR, paid, 0)).toBe('gone')
    })

    it('is not put over something that somebody else recorded meanwhile, by either of two who send at once', async () => {
      const { recordDues, duesOf } = app.dues
      await add('ana')
      const both = await Promise.all([recordDues(TENANT, 'tess', 'ana', YEAR, paid, 0), recordDues(TENANT, 'olga', 'ana', YEAR, { ...nothing, state: 'waived' }, 0)])
      expect(both.map((one) => (one === 'gone' ? one : one.is)).sort()).toEqual(['changed', 'done'])
      expect(await duesOf(TENANT, 'ana', YEAR)).toHaveLength(1)
    })

    it('has what somebody asked for deleted once it is settled, and not before', async () => {
      const { askForArrangement, askOf, recordDues, takeAskBack } = app.dues
      await add('ana')
      await askForArrangement(TENANT, 'ana', YEAR, 'I lost my job')
      await askForArrangement(TENANT, 'ana', YEAR, 'Later in the year')
      expect((await askOf(TENANT, 'ana', YEAR))?.words).toBe('Later in the year')
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, state: 'part' }, 0)
      expect(await askOf(TENANT, 'ana', YEAR)).toBeDefined()
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, state: 'arranged', how: '$5 a month' }, 1)
      expect(await askOf(TENANT, 'ana', YEAR)).toBeUndefined()
      await askForArrangement(TENANT, 'ana', YEAR, 'Again')
      await takeAskBack(TENANT, 'ana', YEAR)
      expect(await app.database.select().from(app.schema.duesAsked)).toEqual([])
    })

    it('makes a table by name, with those on hold only where there is something, and sums with nobody in them', async () => {
      const { everybodysDues, recordDues, sumOfDues } = app.dues
      for (const sub of ['zoe', 'ana', 'bo', 'cy']) await add(sub)
      await add('lapsed', [], 'lapsed')
      await add('owing', [], 'lapsed')
      await recordDues(TENANT, 'tess', 'zoe', YEAR, paid, 0)
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, state: 'part', amount: '5 €', thousandths: 5_000, currency: 'EUR' }, 0)
      await recordDues(TENANT, 'tess', 'bo', YEAR, { ...nothing, state: 'paid', amount: 'two mornings' }, 0)
      await recordDues(TENANT, 'tess', 'owing', YEAR, { ...nothing, state: 'waived' }, 0)
      const people = await everybodysDues(TENANT, none, async () => false, 'en', YEAR)
      expect(people.map(({ name, stand }) => [name, stand.state])).toEqual([['ana', 'part'], ['bo', 'paid'], ['cy', 'none'], ['owing', 'waived'], ['zoe', 'paid']])
      const sums = sumOfDues(people)
      expect(sums).toEqual({ paid: 2, soFar: 0, isMore: true, amounts: [{ thousandths: 5_000, currency: 'EUR' }, { thousandths: 20_000, currency: 'USD' }] })
      expect(JSON.stringify(sums)).not.toMatch(/ana|zoe|bo\b/)
    })

    it('is paid by the way that was picked, by the member until something is recorded, and by whoever keeps the record after', async () => {
      const { pickWay, pickedWay, recordDues, duesOf } = app.dues
      await add('ana')
      const pick = (by: string, way: KeptWay, drawn: string) => pickWay(TENANT, by, 'ana', YEAR, way, drawn, by === 'tess')
      // What it comes to stays what it was as they picked it.
      expect([await pick('ana', MONTHLY, ''), await pick('ana', { ...MONTHLY, yearly: 90_000 }, ''), await pick('ana', SEASON, '')]).toEqual(['done', 'done', 'changed'])
      expect((await pickedWay(TENANT, 'ana', YEAR))?.way).toEqual(MONTHLY)
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, months: [1, 2] }, 0)
      expect([await pick('ana', SEASON, 'monthly'), await pick('tess', SEASON, 'monthly')]).toEqual(['recorded', 'done'])
      expect(await pickedWay(TENANT, 'ana', YEAR)).toMatchObject({ way: SEASON, isOwn: false, by: { name: null } })
      expect((await duesOf(TENANT, 'ana', YEAR)).map(({ months }) => months)).toEqual([[1, 2]])
      expect([await pickedWay(TENANT, 'ana', YEAR - 1), await pickWay(TENANT, 'x', 'nobody', YEAR, SEASON, '', true)]).toEqual([undefined, 'gone'])
    })

    it('is judged by the way they were on as it was recorded, whatever the documents say since', async () => {
      const { duesStandOf, everybodysDues, pickWay, recordDues, toRecordBy } = app.dues
      const [ana, bo] = [await add('ana'), await add('bo')]
      const said = { ...none, ways: waysIn({ yearly: { every: 1, unit: 'year', months: ['march'] }, season: { every: 1, unit: 'month', months: ['april', 'may', 'june', 'july', 'august', 'september', 'october'] } }) }
      await pickWay(TENANT, 'ana', 'ana', YEAR, SEASON, '', false)
      for (const [sub, member] of [['ana', ana], ['bo', bo]] as const) {
        const { way } = toRecordBy(said, YEAR, member.joinedAt, await duesStandOf(TENANT, member, said, YEAR))
        await recordDues(TENANT, 'tess', sub, YEAR, { ...paid, months: SEASON.months }, 0, sub === 'ana' ? way : SEASON)
      }
      // The next year's rules are adopted: once a year, for more.
      const now = { ...none, yearly: 50_000, ways: waysIn({ yearly: { every: 1, unit: 'year', months: ['march'] } }) }
      for (const member of [ana, bo]) {
        const { stand, way } = await duesStandOf(TENANT, member, now, YEAR)
        expect([stand.state, stand.isPaid, stand.isUpToDate, stand.isOpen, stand.parts.map(({ amount }) => amount?.thousandths), way]).toEqual(['paid', true, true, false, [2_850, 2_850, 2_850, 2_850, 2_850, 2_850, 2_900], SEASON])
      }
      // Whoever keeps the record moves them over to what there is now: that takes nothing of what they paid away.
      await pickWay(TENANT, 'tess', 'ana', YEAR, keptAs(now.ways[0], now), 'season', true)
      expect((await duesStandOf(TENANT, ana, now, YEAR)).stand).toMatchObject({ state: 'paid', isUpToDate: true, isOpen: false })
      const people = await everybodysDues(TENANT, now, async () => false, 'en', YEAR)
      expect(people.map(({ name, stand }) => [name, stand.state])).toEqual([['ana', 'paid'], ['bo', 'paid']])
    })

    it('has last year to write down in January as it was in December: by the ways there are now, where nothing was kept, and with no amount', async () => {
      const { duesStandOf, pickWay, recordDues, toRecordBy } = app.dues
      const ana = await add('ana')
      const said = { ...none, ways: waysIn({ season: { every: 1, unit: 'month', months: ['april', 'may', 'june', 'july', 'august', 'september', 'october'] } }) }
      const by = async (year: number, theirs = said) => toRecordBy(theirs, year, ana.joinedAt, await duesStandOf(TENANT, ana, theirs, year))
      expect((await by(YEAR)).parts.map(({ month, amount }) => [month, amount?.thousandths])).toEqual([4, 5, 6, 7, 8, 9, 10].map((month) => [month, month === 10 ? 2_900 : 2_850]))
      // What it asked then isn't known.
      expect((await by(YEAR - 1)).parts).toEqual(SEASON.months.map((month) => ({ month, state: 'none', amount: null })))
      expect((await by(YEAR - 1)).way).toMatchObject({ id: 'season', months: SEASON.months, yearly: null })
      // With several, none is picked for them, and the year before that is over for good.
      const both = await by(YEAR - 1, { ...said, ways: [...waysIn({ monthly: { every: 1, unit: 'month' } }), ...said.ways] })
      expect([both.ways.map(({ id }) => id), both.way, both.parts]).toEqual([['monthly', 'season'], undefined, []])
      expect(await by(YEAR - 2)).toEqual({ ways: [], way: undefined, parts: [] })
      // One that was picked counts, and can be put right until something is recorded by it.
      await pickWay(TENANT, 'ana', 'ana', YEAR - 1, MONTHLY, '', false)
      expect(await by(YEAR - 1)).toMatchObject({ ways: [{ id: 'season' }], way: MONTHLY, parts: { length: 12 } })
      await recordDues(TENANT, 'tess', 'ana', YEAR - 1, { ...paid, months: [1] }, 0, MONTHLY)
      expect(await by(YEAR - 1)).toMatchObject({ ways: [], way: MONTHLY, parts: { length: 12 } })
    })

    it('has whoever still waits for an answer from a year that is over', async () => {
      const { askForArrangement, askingBefore, countDuesAsks, recordDues } = app.dues
      for (const sub of ['ana', 'bo']) await add(sub)
      await askForArrangement(TENANT, 'ana', YEAR - 1, 'Could I pay in June?')
      await askForArrangement(TENANT, 'bo', YEAR, 'Later')
      // Of whichever year, but for what whoever reads the number wrote themselves.
      expect(await Promise.all([countDuesAsks(TENANT, 'tess'), countDuesAsks(TENANT, 'bo'), countDuesAsks('other.test', 'tess')])).toEqual([2, 1, 0])
      expect((await askingBefore(TENANT, YEAR)).map(({ name, year }) => [name, year])).toEqual([['ana', YEAR - 1]])
      await recordDues(TENANT, 'tess', 'ana', YEAR - 1, { ...nothing, state: 'waived' }, 0)
      expect(await askingBefore(TENANT, YEAR)).toEqual([])
      expect(await countDuesAsks(TENANT, 'tess')).toBe(1)
    })

    it('goes with a member who leaves the table, and is in nothing that another service is told', async () => {
      await add('ana', ['Gardener'])
      await app.dues.recordDues(TENANT, 'tess', 'ana', YEAR, paid, 0)
      await app.dues.askForArrangement(TENANT, 'ana', YEAR, 'Later')
      await app.dues.pickWay(TENANT, 'ana', 'ana', YEAR, MONTHLY, '', true)
      const claim = app.members.membershipClaim((await app.members.findMember(TENANT, 'ana'))!)
      expect(JSON.stringify(claim)).not.toMatch(/dues|paid|1042|monthly/)
      await app.database.delete(app.schema.members).where(and(eq(app.schema.members.tenant, TENANT), eq(app.schema.members.sub, 'ana')))
      expect([await app.database.select().from(app.schema.dues), await app.database.select().from(app.schema.duesAsked), await app.database.select().from(app.schema.duesWays)]).toEqual([[], [], []])
    })
  })

  describe('without documents', () => {
    beforeEach(async () => start())
    it('there is nothing of dues, good standing or renewal anywhere', async () => {
      const ana = await add('ana', ['Officer'])
      const { duesSaid, hasDues, renewalSaid, mayKeepDues } = app.policy
      expect([await duesSaid(app.site, ana.joinedAt), await hasDues(app.site), await renewalSaid(app.site), await app.membership.goodStandingOf(app.site, ana, true)]).toEqual([undefined, false, [], []])
      expect([await mayKeepDues(app.site, ana, 'Preview'), await mayKeepDues(app.site, { ...ana, roles: ['Gardener'] }, 'Preview'), await mayKeepDues(app.site, { ...ana, roles: [] }, 'Preview')]).toEqual([true, false, false])
    })
  })

  describe.runIf(hasOpa)("by the organization's documents", () => {
    beforeAll(async () => start(garden()))
    beforeEach(async () => {
      await app.database.delete(app.schema.members)
      await app.database.delete(app.schema.policyDecisions)
    })

    it('says what the dues are in their words, both of what may be so, and what is worked out', async () => {
      expect(await app.policy.duesSaid(app.site, new Date('2020-01-01'))).toEqual({
        words: 'Dues are $20 a year. They pay for tools, seeds and water.',
        currency: 'USD',
        yearly: 20_000,
        payment: 'Dues are paid every year in March, all at once, or in equal parts. Whoever pays in parts says so before the first is due.',
        ways: [
          { id: 'yearly', isWhole: true, months: [3], amount: null },
          { id: 'monthly', isWhole: false, months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], amount: null },
          { id: 'season', isWhole: false, months: [4, 5, 6, 7, 8, 9, 10], amount: 3_000 },
        ],
        collected: ['Dues are collected in March, unless other arrangements are made.'],
        afterJoining: ['Dues are due 30 days after joining.'],
        prorated: [{ when: 'they joined between March and September', says: 'the whole dues' }, { when: '', says: 'half the dues' }],
        relief: 'more volunteer hours, or dues that another member gives',
      })
      expect((await app.policy.duesSaid(app.site, new Date()))?.isNotDueYet).toBe(true)
      expect(await app.policy.renewalSaid(app.site)).toEqual(['A membership is renewed at least 30 days before it ends.'])
      expect(await app.database.select().from(app.schema.policyDecisions)).toEqual([])
    })

    it('has the record kept by whom they say, and nobody else', async () => {
      const may = (roles: string[]) => app.policy.mayKeepDues(app.site, { sub: 'x', roles }, 'Preview')
      expect([await may(['Treasurer']), await may(['Officer']), await may([])]).toEqual([true, false, false])
    })

    it('tells good standing what is known, and never that somebody has not paid where nothing is recorded', async () => {
      const ana = await add('ana')
      const { recordDues } = app.dues
      const stands = async (sees = true) => (await app.membership.goodStandingOf(app.site, ana, sees))?.map(({ id, state, words }) => [id, state, words])
      const part = ['part', 'unkept', 'they take part in the life of the garden']
      const hours = ['hours', 'left', 'A member gives 6 hours in 12 months.']
      const unknown = ['dues', 'unkept', "this year's dues are paid, the dues were waived"]
      expect(await stands()).toEqual([unknown, hours, part])
      // They are kept here, and so that is not what is said of them: with nothing recorded, it is that. What isn't kept has nothing of dues on it, nor has anything for whoever may not know.
      const ofDues = async (sees: boolean) => (await app.membership.goodStandingOf(app.site, ana, sees))?.map(({ dues }) => dues)
      expect([await ofDues(true), await ofDues(false)]).toEqual([['none', undefined, undefined], [undefined, undefined, undefined]])
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, state: 'part' }, 0)
      // Not before the month is over that they are paid in: until then nobody is behind for having paid a part.
      expect(await stands()).toEqual([MONTH > 3 ? ['dues', 'left', "This year's dues are not paid yet. If they are hard to pay, ask."] : ['dues', 'depends', unknown[2]], hours, part])
      // Whoever may let people in and does not keep the dues is told as little as before.
      expect(await stands(false)).toEqual([unknown, hours, part])
      await recordDues(TENANT, 'tess', 'ana', YEAR, paid, 1)
      expect((await stands())![0]).toEqual(['dues', 'met', "this year's dues are paid, the dues were waived"])
      await recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, state: 'waived' }, 2)
      expect((await stands())![0][1]).toBe('met')
      // Paid up so far, where the documents ask for the whole year: that is for somebody to say, and not that they fall short.
      const bo = await add('bo')
      await app.dues.pickWay(TENANT, 'bo', 'bo', YEAR, MONTHLY, '', false)
      await recordDues(TENANT, 'tess', 'bo', YEAR, { ...paid, months: [...OVER, MONTH].slice(0, 11) }, 0)
      expect((await app.membership.goodStandingOf(app.site, { ...bo, joinedAt: new Date('2020-01-01') }, true))![0].state).toBe('depends')
      await app.database.insert(app.schema.hours).values([{ tenant: TENANT, id: '00000000-0000-4000-8000-000000000001', sub: 'ana', day: sql`(now() - interval '11 months')::date`, minutes: 360, kind: 'open', what: 'x' }, { tenant: TENANT, id: '00000000-0000-4000-8000-000000000002', sub: 'ana', day: sql`(now() - interval '13 months')::date`, minutes: 600, kind: 'work', what: 'x' }])
      expect((await app.membership.goodStandingOf(app.site, ana, true))![1]).toMatchObject({ id: 'hours', state: 'met', hours: { minutes: 360, needed: 360 } })
      // Nothing comes of it.
      expect((await app.members.findMember(TENANT, 'ana'))?.status).toBe('active')
      expect(await app.database.select().from(app.schema.policyDecisions)).toEqual([])
    })
  })

  describe.runIf(hasOpa)('by documents that ask for what is due so far', () => {
    beforeAll(async () => start(garden((documents) => saying(documents, 'good-standing', 'dues-paid', 'dues-up-to-date'))))
    beforeEach(async () => void (await app.database.delete(app.schema.members)))

    it('somebody who pays in parts is in good standing with each that is due, and is reminded of none', async () => {
      const ana = await add('ana')
      const { pickWay, recordDues, duesStandOf } = app.dues
      const stands = async () => (await app.membership.goodStandingOf(app.site, ana, true))![0].state
      const said = (await app.policy.duesSaid(app.site, ana.joinedAt))!
      const over = OVER
      await pickWay(TENANT, 'ana', 'ana', YEAR, MONTHLY, '', false)
      expect(await stands()).toBe(over.length > 0 ? 'unkept' : 'met')
      await app.reminders.sendReminders(TENANT, 'tess', { to: [ana.id], about: 'dues', words: 'gentle', line: null })
      expect(await app.reminders.remindersFor(app.site, ana)).toHaveLength(over.length > 0 ? 1 : 0)
      if (over.length > 0) await recordDues(TENANT, 'tess', 'ana', YEAR, { ...paid, months: over }, 0)
      expect([await stands(), (await duesStandOf(TENANT, ana, { ...said, isNotDueYet: undefined })).stand.state]).toEqual(['met', over.length > 0 ? 'so-far' : 'none'])
      expect(await app.reminders.remindersFor(app.site, ana)).toEqual([])
      if (over.length > 1) {
        // Let go of one month, and the next is open: they have paid nothing, and nothing says that they have.
        const bo = await add('bo')
        await pickWay(TENANT, 'bo', 'bo', YEAR, MONTHLY, '', false)
        await recordDues(TENANT, 'tess', 'bo', YEAR, { ...nothing, state: 'waived', months: [over[0]] }, 0)
        await app.reminders.sendReminders(TENANT, 'tess', { to: [bo.id], about: 'dues', words: 'gentle', line: null })
        expect((await app.reminders.remindersFor(app.site, bo)).map(({ isBegun }) => isBegun)).toEqual([false])
        await recordDues(TENANT, 'tess', 'ana', YEAR, { ...nothing, months: [over[0]] }, 1)
        expect(await stands()).toBe('left')
      }
    })
  })

  describe.runIf(hasOpa)('under a parent organization with a license of its own', () => {
    beforeEach(async () => void (await app?.database.delete(app.schema.members)))
    const everything = async () => {
      const ana = await add('ana')
      const [longAgo, justNow] = [await app.policy.duesSaid(app.site, ana.joinedAt), await app.policy.duesSaid(app.site, new Date())]
      return { longAgo, justNow, renewal: await app.policy.renewalSaid(app.site), roles: await app.policy.rolesSaid(app.site), standing: await app.membership.goodStandingOf(app.site, ana, true) }
    }

    it('is told what its own documents say, and nothing of what it owes for the license', async () => {
      await start(garden())
      const alone = await everything()
      await app.database.delete(app.schema.members)
      await start(organization((documents) => cpSync(path.join(ROOT, 'e2e/documents'), documents, { recursive: true }), landTrust))
      // The license is there, with an answer to every question.
      const [{ createPolicy }, { getConfig }] = await Promise.all([import('@fairgarden/policy'), import('@fairgarden/members/lib/config')])
      for (const of of ['dues', 'dues-payment', 'dues-timing', 'dues-collection', 'dues-proration', 'dues-relief', 'good-standing', 'renewal']) {
        const policy = createPolicy<{ asked: { input: object; result: { by?: { by: string }[] } } }>({ name: 'test', standards: { asked: `membership.fairgarden.org/policies/${of}` }, source: getConfig().policy.source, builtIn: { asked: () => ({}) }, loggers: [] })
        expect((await policy.decide('asked', { tenant: TENANT, facts: {} })).by?.map(({ by }) => by).sort(), of).toEqual([expect.stringMatching(/^handbook\["land-trust"\]\.policies\["the-[\w-]+-of-the-license"\]\.decision$/), expect.stringMatching(/^handbook\["maple-street-community-garden"\]\./)])
      }
      const under = await everything()
      expect(JSON.stringify(under)).not.toMatch(/license|Trustee|100000/)
      expect(under).toEqual(alone)
      expect(under.longAgo).toMatchObject({ words: 'Dues are $20 a year. They pay for tools, seeds and water.', yearly: 20_000 })
    })

    it('has no dues where the license alone speaks of any', async () => {
      await start(organization(undefined, landTrust))
      const { longAgo, justNow, renewal, standing } = await everything()
      expect([longAgo, justNow, renewal, standing]).toEqual([undefined, undefined, [], []])
    })
  })

  describe.runIf(hasOpa)('by the documents of a garden whose year begins in March', () => {
    // As 11th Street's, had they a month for what is once a year.
    beforeAll(async () =>
      start(
        garden((documents) => {
          saying(documents, 'dues-payment', '"months": ["march"]', '"months": ["march"], "note": "from March to March"')
          saying(documents, 'dues-payment', '"monthly": {"every": 1, "unit": "month"},', '')
          saying(documents, 'good-standing', 'dues-paid', 'dues-up-to-date')
        })
      )
    )
    it('nobody is behind, or reminded, before the end of March, and what was paid last March is in its own year', async () => {
      const [ana, tess] = [await add('ana'), await add('tess', ['Treasurer'])]
      const { duesStandOf, recordDues } = app.dues
      const said = (await app.policy.duesSaid(app.site, ana.joinedAt))!
      await recordDues(TENANT, 'tess', 'ana', YEAR - 1, paid, 0)
      const [last, now] = [await duesStandOf(TENANT, ana, said, YEAR - 1), await duesStandOf(TENANT, ana, said)]
      expect(last.stand).toMatchObject({ state: 'paid', isPaid: true, isOpen: false })
      const isOver = MONTH > 3
      expect(now.stand).toMatchObject({ state: 'none', isOpen: isOver, left: isOver ? [3] : [], ...(isOver ? {} : { next: 3, isUpToDate: true }) })
      expect((await app.reminders.leftOf(app.site, tess, 'dues', 'en')).map(({ name }) => name)).toEqual(isOver ? ['ana'] : [])
      expect((await app.membership.goodStandingOf(app.site, ana, true))![0].state).toBe(isOver ? 'unkept' : 'met')
    })
  })

  describe('what a member is', () => {
    beforeEach(async () => {
      signsInAgain.mockClear()
      await start()
    })
    const to = (roles: string[], status: 'active' | 'lapsed' = 'active') => ({ roles, status, because: 'As agreed in May' })

    it('is changed by whoever may let people in, with who, from what and why kept, and never by themselves', async () => {
      const { changeMembership, changesOf, standingKey } = app.membership
      const [ana, bo] = [await add('ana', ['Gardener']), await add('bo', ['Officer'])]
      expect(await changeMembership(app.site, 'bo', 'bo', to(['Officer', 'President']), standingKey(bo))).toBe('own')
      expect(await changeMembership(app.site, 'ana', 'bo', to([]), standingKey(bo))).toBe('not-yours')
      expect(await changeMembership(app.site, 'bo', 'ana', to(['Treasurer', ' treasurer', '']), standingKey(ana))).toBe('done')
      // Sent again: it is so already.
      expect(await changeMembership(app.site, 'bo', 'ana', to(['treasurer']), standingKey(ana))).toMatchObject({ changed: { roles: ['Treasurer'] } })
      expect(await changeMembership(app.site, 'bo', 'ana', to(['Treasurer']), standingKey(ana))).toBe('done')
      expect(await changesOf(TENANT, 'ana')).toMatchObject([{ added: ['Treasurer'], taken: ['Gardener'], statusBefore: 'active', status: 'active', because: 'As agreed in May', by: { name: 'bo' } }])
      expect(await changesOf(TENANT, 'bo')).toEqual([])
      // Once, for the one change there was.
      expect(signsInAgain.mock.calls.map(([, , sub]) => sub)).toEqual(['ana'])
      expect((await app.membership.rolesHere(app.site, 'en'))).toEqual(['Gardener', 'Officer', 'Treasurer'])
    })

    it('is changed by whoever runs the service as well, and the member reads that it was them', async () => {
      const token = randomBytes(32).toString('base64url')
      vi.stubEnv('FG_OPERATOR_TOKEN', token)
      vi.spyOn(console, 'info').mockImplementation(() => undefined)
      await start()
      await add('ana', ['Gardener'])
      await app.database.update(app.schema.members).set({ email: 'ana@example.com' })
      const { assignRoles } = await import('@fairgarden/members/lib/role-assignments')
      const { status } = await assignRoles(new Request(`https://${TENANT}/api/v1alpha1/roleassignments`, { method: 'POST', headers: { host: TENANT, 'content-type': 'application/json', authorization: `Bearer ${token}` }, body: JSON.stringify({ spec: { email: 'ana@example.com', roles: ['President'] } }) }), `host~${TENANT}`)
      vi.unstubAllEnvs()
      expect(status).toBe(201)
      expect(await app.membership.changesOf(TENANT, 'ana')).toMatchObject([{ added: ['President'], taken: ['Gardener'], through: 'operator', because: null, by: { name: null } }])
    })

    it('leaves somebody who may let people in, though two take it from each other at once', async () => {
      const { changeMembership, othersWhoConfirm, standingKey } = app.membership
      const [ana, bo] = [await add('ana', ['Officer']), await add('bo', ['Officer'])]
      expect(await othersWhoConfirm(app.site, 'ana')).toEqual([{ name: 'bo' }])
      const both = await Promise.all([changeMembership(app.site, 'ana', 'bo', to([]), standingKey(bo)), changeMembership(app.site, 'bo', 'ana', to(['Officer'], 'lapsed'), standingKey(ana))])
      expect(both.sort()).toEqual(['done', 'not-yours'])
      const left = (await app.database.select().from(app.schema.members)).filter(({ roles, status }) => roles.includes('Officer') && status === 'active')
      expect(left).toHaveLength(1)
      expect(await othersWhoConfirm(app.site, left[0].sub)).toEqual([])
    })
  })

  describe.runIf(hasOpa)('what a role brings', () => {
    beforeAll(async () => start(garden()))
    beforeEach(async () => void (await app.database.delete(app.schema.members)))

    it('is asked of the documents, of each role that they name', async () => {
      expect(await app.policy.rolesSaid(app.site)).toEqual(['Membership Secretary', 'Treasurer'])
      expect(await app.membership.broughtByEach(app.site, ['Treasurer', 'Officer', 'officer', 'Gardener'])).toEqual([
        { role: 'Treasurer', rights: ['keeps-dues'] },
        { role: 'Officer', rights: ['confirms', 'administers'] },
        { role: 'officer', rights: ['confirms', 'administers'] },
        { role: 'Gardener', rights: [] },
      ])
    })
  })

  describe('a reminder', () => {
    // Once a year, and no month for it: somebody can be reminded at any time.
    beforeEach(async () => start(hasOpa ? garden((documents) => saying(documents, 'dues-payment', ', "months": ["march"]', '')) : undefined))

    it.runIf(hasOpa)('is offered of dues once anything is due, or by hand where nobody knows when that is, and never of somebody who paid, asked, or is on hold', async () => {
      const tess = await add('tess', ['Treasurer'])
      const [, bo, , , held] = [await add('ana'), await add('bo'), await add('cy'), await add('di'), await add('held')]
      const { leftOf, remindersFor, sendReminders } = app.reminders
      await app.dues.recordDues(TENANT, 'tess', 'bo', YEAR, { ...paid, state: 'part' }, 0)
      await app.dues.recordDues(TENANT, 'tess', 'held', YEAR, { ...paid, state: 'part' }, 0)
      await app.dues.recordDues(TENANT, 'tess', 'cy', YEAR, paid, 0)
      await app.dues.askForArrangement(TENANT, 'di', YEAR, 'Later')
      await app.database.update(app.schema.members).set({ status: 'lapsed' }).where(eq(app.schema.members.sub, 'held'))
      const left = async () => (await leftOf(app.site, tess, 'dues', 'en')).map(({ name, isBegun, isForThemToSay }) => [name, isBegun, isForThemToSay])
      expect(await left()).toEqual([['ana', false, true], ['bo', true, true]])
      expect(await sendReminders(TENANT, 'tess', { to: [held.id], about: 'dues', words: 'gentle', line: null })).toBe(0)
      // What they read of it is so: something of theirs is written down already.
      await sendReminders(TENANT, 'tess', { to: [bo.id], about: 'dues', words: 'gentle', line: null })
      expect(await remindersFor(app.site, bo)).toMatchObject([{ isBegun: true }])

      await start(garden())
      const [again] = [await add('tess', ['Treasurer']), await add('ana')]
      expect((await app.reminders.leftOf(app.site, again, 'dues', 'en')).map(({ name, isForThemToSay }) => [name, isForThemToSay])).toEqual(MONTH > 3 ? [['ana', false]] : [])
    })

    it.runIf(hasOpa)('of hours is by hand, as the year is not over, and of nobody on hold', async () => {
      const [olga] = [await add('olga', ['Officer']), await add('ana'), await add('held', [], 'lapsed')]
      // Who has some already, and is in the table with it.
      await app.database.insert(app.schema.hours).values({ tenant: TENANT, id: '00000000-0000-4000-8000-000000000003', sub: 'held', day: `${YEAR}-01-01`, minutes: 60, kind: 'work', what: 'Weeded' })
      expect((await app.reminders.leftOf(app.site, olga, 'hours', 'en')).map(({ name, isBegun, isForThemToSay }) => [name, isBegun, isForThemToSay])).toEqual([['ana', false, true]])
    })

    it.runIf(hasOpa)('is sent once a month about the same thing, whoever sends it, and goes once that is done or it is put away', async () => {
      const [ana, bo] = [await add('ana'), await add('bo')]
      await add('tess', ['Treasurer'])
      const { sendReminders, remindersFor, putAway, remindedLately } = app.reminders
      const send = (by: string, about: 'dues' | 'hours' = 'dues') => sendReminders(TENANT, by, { to: [ana.id, bo.id, 'nobody'], about, words: 'talk', line: 'See you Sunday' })
      expect((await Promise.all([send('tess'), send('ana')])).reduce((one, other) => one + other)).toBeLessThanOrEqual(3)
      expect(await app.database.$count(app.schema.reminders)).toBe(2)
      expect([await send('tess'), (await remindedLately(TENANT, 'dues')).size]).toEqual([0, 2])
      expect(await remindersFor(app.site, ana)).toMatchObject([{ about: 'dues', words: 'talk', line: 'See you Sunday', by: 'tess' }])
      // Asking for something else answers it, for as long as they ask.
      await app.dues.askForArrangement(TENANT, 'ana', YEAR, 'Later')
      expect(await remindersFor(app.site, ana)).toEqual([])
      await app.dues.takeAskBack(TENANT, 'ana', YEAR)
      expect(await remindersFor(app.site, ana)).toHaveLength(1)
      // About something else, it is another.
      expect(await send('tess', 'hours')).toBe(2)
      const [mine] = (await remindersFor(app.site, ana)).filter(({ about }) => about === 'dues')
      await putAway(TENANT, 'bo', mine.id)
      expect(await remindersFor(app.site, ana)).toHaveLength(2)
      await putAway(TENANT, 'ana', mine.id)
      expect((await remindersFor(app.site, ana)).map(({ about }) => about)).toEqual(['hours'])
      await app.dues.recordDues(TENANT, 'tess', 'bo', YEAR, paid, 0)
      expect((await remindersFor(app.site, bo)).map(({ about }) => about)).toEqual(['hours'])
      // A month on, there can be another; and an earlier one that was put away stays away.
      await app.database.update(app.schema.reminders).set({ sentAt: sql`now() - interval '32 days'` })
      expect(await send('tess')).toBe(2)
    })
  })
})
