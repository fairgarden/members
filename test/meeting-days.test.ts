import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { DAYS } from '@fairgarden/members/lib/availability-written'
import { clockIn, clocksIn } from '@fairgarden/members/lib/hours-written'
import { LANGUAGES } from '@fairgarden/members/lib/languages'
import { meetingDayIn } from '@fairgarden/members/lib/meeting-days'

// What the pages are put into words by, which is the localization package's own.
const { FluentBundle, FluentResource } = createRequire(import.meta.resolve('@fairgarden/localization/package.json'))('@fluent/bundle') as {
  FluentBundle: new (locale: string) => {
    addResource: (resource: unknown) => void
    getMessage: (id: string) => { value: unknown } | undefined
    formatPattern: (pattern: unknown, props: Record<string, string>, errors: Error[]) => string
  }
  FluentResource: new (source: string) => unknown
}
const WORDS = path.resolve(import.meta.dirname, '../app/[tenant]/[locale]/[prefs]/[flags]/committees/_locales')
const bundles = Object.fromEntries(
  LANGUAGES.map(({ locale }) => {
    const bundle = new FluentBundle(locale)
    bundle.addResource(new FluentResource(readFileSync(path.join(WORDS, `${locale}.ftl`), 'utf8')))
    return [locale, bundle]
  })
)

/** What the page says of a `meets`, or null where it says nothing: without the marks that keep a time in its place, and with plain spaces. */
const said = (meets: unknown, locale = 'en'): string | null => {
  const found = meetingDayIn(meets)
  if (!found) return null
  const { often, week, day, starts, ends } = found
  const errors: Error[] = []
  const time = starts ? (ends ? clocksIn(locale, starts, ends) : clockIn(locale, starts)) : 'none'
  const text = bundles[locale].formatPattern(bundles[locale].getMessage('meets')!.value, { often, week: week ?? 'none', day, time }, errors)
  expect(errors).toEqual([])
  return text.replace(/[\u2068\u2069]/g, '').replace(/[\u2009\u202f\u00a0]/g, ' ')
}
const monday = { day: 'monday', week: 'first', starts: '18:30', ends: '19:30' }

describe('the day a committee meets by itself', () => {
  it.each([
    [{ often: 'weekly', day: 'monday', starts: '18:30', ends: '19:30' }, 'Every Monday, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'twice-a-month', week: 'first-and-third' }, 'The first and third Monday of every month, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'twice-a-month', week: 'second-and-fourth' }, 'The second and fourth Monday of every month, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'monthly' }, 'The first Monday of every month, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'every-two-months' }, 'The first Monday of every other month, starting in January, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'quarterly' }, 'The first Monday of January, April, July, and October, 6:30 – 7:30 PM'],
    [{ ...monday, often: 'yearly' }, 'The first Monday of January, once a year, 6:30 – 7:30 PM'],
    [{ often: 'monthly', week: 'last', day: 'sunday' }, 'The last Sunday of every month'],
    [{ often: 'weekly', day: 'saturday' }, 'Every Saturday'],
    [{ often: 'weekly', day: 'friday', starts: '18:00' }, 'Every Friday, 6:00 PM'],
  ])('is said in words: %j', (meets, words) => {
    expect(said(meets)).toBe(words)
  })

  it('has its words agree with the day where a language wants that', () => {
    const [first, last, weekly, twice] = [{ often: 'monthly', week: 'first' }, { often: 'monthly', week: 'last' }, { often: 'weekly' }, { often: 'twice-a-month', week: 'second-and-fourth' }]
    expect(['monday', 'wednesday', 'sunday'].map((day) => said({ ...first, day }, 'ru'))).toEqual(['Первый понедельник каждого месяца', 'Первая среда каждого месяца', 'Первое воскресенье каждого месяца'])
    expect(['monday', 'saturday', 'sunday'].map((day) => said({ ...twice, day }, 'ru'))).toEqual(['Второй и четвёртый понедельник каждого месяца', 'Вторая и четвёртая суббота каждого месяца', 'Второе и четвёртое воскресенье каждого месяца'])
    // Months, too, in the case that they need there.
    const quarterly = { often: 'quarterly', week: 'first', day: 'monday' }
    expect(['ru', 'pl', 'de', 'bn'].map((locale) => said(quarterly, locale))).toEqual(['Первый понедельник января, апреля, июля и октября', 'Pierwszy poniedziałek stycznia, kwietnia, lipca i października', 'Am ersten Montag im Januar, April, Juli und Oktober', 'জানুয়ারি, এপ্রিল, জুলাই ও অক্টোবরের প্রথম সোমবার'])
    expect(['every-two-months', 'yearly'].map((often) => said({ ...quarterly, often }, 'ru'))).toEqual(['Первый понедельник месяца, раз в два месяца, начиная с января', 'Первый понедельник января, раз в год'])
    expect(['tuesday', 'wednesday'].map((day) => said({ ...weekly, day }, 'pl'))).toEqual(['Każdy wtorek', 'Każda środa'])
    expect(['saturday', 'sunday'].map((day) => said({ ...last, day }, 'it'))).toEqual(['L’ultimo sabato di ogni mese', 'L’ultima domenica di ogni mese'])
    expect(['monday', 'saturday'].map((day) => said({ ...weekly, day }, 'es'))).toEqual(['Todos los lunes', 'Todos los sábados'])
    expect(['friday', 'thursday'].map((day) => said({ ...first, day }, 'ur'))).toEqual(['ہر مہینے کا پہلا جمعہ', 'ہر مہینے کی پہلی جمعرات'])
  })

  it('is said in every language for every day, without a word missing', () => {
    const which = [
      { often: 'weekly' },
      ...['first-and-third', 'second-and-fourth'].map((week) => ({ often: 'twice-a-month', week })),
      ...['monthly', 'every-two-months', 'quarterly', 'yearly'].flatMap((often) => ['first', 'second', 'third', 'fourth', 'last'].map((week) => ({ often, week }))),
    ]
    for (const { locale } of LANGUAGES) {
      const all = which.flatMap((one) => DAYS.map((day) => said({ ...one, day }, locale)))
      // Each says something of its own, and none has a gap, or a name of something in place of it.
      expect(new Set(all).size, locale).toBe(which.length * DAYS.length)
      expect(all.filter((one) => !one || /[{}$]|\s\s|^\s|\s$|\s[,،，]/.test(one)), locale).toEqual([])
    }
  })

  it('is none where the documents say none that is known here', () => {
    for (const meets of [undefined, null, 'mondays', [], {}, { often: 'monthly', day: 'monday' }, { often: 'monthly', week: 'fifth', day: 'monday' }, { often: 'daily', day: 'monday' }, { often: 'weekly', day: 'someday' }, { ...monday, often: 'twice-a-month' }, { ...monday, often: 'monthly', week: 'first-and-third' }])
      expect(meetingDayIn(meets), JSON.stringify(meets)).toBeNull()
  })

  it('has no time but one that is on a clock, and no end without a start or before it', () => {
    const at = (starts?: unknown, ends?: unknown) => {
      const found = meetingDayIn({ often: 'weekly', day: 'monday', starts, ends, room: 'the shed' })
      return found && [found.starts, found.ends]
    }
    expect([at(), at('18:30'), at('18:30', '19:30'), at('6:30 PM', '19:30'), at(undefined, '19:30'), at('19:30', '18:30'), at('24:00'), at(18.5)]).toEqual([[null, null], ['18:30', null], ['18:30', '19:30'], [null, null], [null, null], ['19:30', null], [null, null], [null, null]])
  })
})
