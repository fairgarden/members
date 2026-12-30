import { describe, expect, it } from 'vitest'
import { LANGUAGE_TAGS } from '@fairgarden/members/lib/languages'
import { BLANK, byMonth, dayIn, dayNow, dayShort, latestFor, lengthIn, listIn, minutesIn, minutesOf, monthIn, monthNamed, monthOf, together, typedOf, writtenIn, yearOf, type HoursKind, type Typed } from '@fairgarden/members/lib/hours-written'

const NOW = '2026-12-24T15:00'
const typed = (more: Partial<Typed>): Typed => ({ ...BLANK, day: '2026-12-24', hours: '1', what: 'Swept the path', ...more })
const wrong = (more: Partial<Typed>, now = NOW) => {
  const written = writtenIn(typed(more), now)
  return 'wrong' in written ? written.wrong : undefined
}
const entry = (day: string, minutes: number, kind: HoursKind = 'work', struckAt: Date | null = null) => ({ day, minutes, kind, struckAt })

describe('an entry as it is written down', () => {
  it('is the day, when it started, how long it was, what and of which kind', () => {
    expect(writtenIn(typed({ start: '13:15', hours: '1', minutes: '30', what: '  Swept \u202Ethe path\r\nand \u2067the steps\u2069 \0', kind: 'open' }), NOW)).toEqual({
      entry: { day: '2026-12-24', startedAt: '13:15', minutes: 90, kind: 'open', what: 'Swept the path\nand the steps' },
    })
    // When it started need not be said, and other work is what is picked already.
    expect(writtenIn(typed({}), NOW)).toEqual({ entry: { day: '2026-12-24', startedAt: null, minutes: 60, kind: 'work', what: 'Swept the path' } })
  })

  it('takes a length however somebody writes a number', () => {
    for (const [hours, minutes, all] of [['1.5', '', 90], ['1,5', '', 90], ['', '45', 45], ['0', '90', 90], ['.5', '', 30], ['٢', '٣٠', 150], ['۲', '', 120], ['২', '৩০', 150], ['0.33', '', 20]] as const)
      expect(minutesIn({ hours, minutes }), `${hours} and ${minutes}`).toEqual({ minutes: all })
    for (const [hours, minutes, why] of [
      ['', '', { hours: 'missing' }],
      ['0', '0', { hours: 'missing' }],
      ['two', '', { hours: 'unread' }],
      ['-1', '', { hours: 'unread' }],
      ['1', 'x', { minutes: 'unread' }],
      ['24', '1', { hours: 'too-long' }],
      ['99999', '', { hours: 'unread' }],
    ] as const)
      expect(minutesIn({ hours, minutes }), `${hours} and ${minutes}`).toEqual({ wrong: why })
  })

  it('is not in the future, not past midnight, and says every box that is wrong at once', () => {
    expect(wrong({ day: '2026-12-25' })).toEqual({ day: 'future' })
    expect(wrong({ start: '15:30' })).toEqual({ start: 'future' })
    expect(wrong({ start: '14:30', hours: '3' })).toEqual({ hours: 'future' })
    expect(wrong({ hours: '20' })).toEqual({ hours: 'future' })
    // Rounded up a little.
    expect(wrong({ start: '14:10' })).toBeUndefined()
    expect(wrong({ day: '2026-12-23', start: '23:30', hours: '1' })).toEqual({ hours: 'past-midnight' })
    expect(wrong({ day: '2026-12-23', start: '23:00', hours: '1' })).toBeUndefined()
    expect(wrong({ day: '2026-12-23', hours: '24' })).toBeUndefined()
    expect(wrong({ day: '2026-02-30' })).toEqual({ day: 'unread' })
    expect(wrong({ day: '0026-12-24' })).toEqual({ day: 'long-ago' })
    expect(wrong({ day: '2024-02-29' })).toBeUndefined()
    expect(wrong({ start: '25:00' })).toEqual({ start: 'unread' })
    expect(wrong({ day: '', hours: '', what: ' \u200b ' })).toEqual({ day: 'missing', hours: 'missing', what: 'missing' })
    expect(wrong({ what: 'x'.repeat(501) })).toEqual({ what: 'too-long' })
  })

  it('goes by the clock where they are, as far as there is such a place', () => {
    const now = Date.parse('2026-12-24T12:00:00Z')
    expect(latestFor('2026-12-24T07:00', now)).toBe('2026-12-24T07:00')
    // Nowhere on Earth, or nothing said: the latest it is anywhere.
    for (const told of ['2026-12-26T07:00', '2026-12-20T07:00', 'now', null]) expect(latestFor(told, now)).toBe('2026-12-25T02:15')
  })

  it('goes back into the form as it was', () => {
    const written = { day: '2026-12-24', startedAt: '09:05', minutes: 95, kind: 'open', what: 'Kept the gate' } as const
    expect(writtenIn(typedOf(written), NOW)).toEqual({ entry: written })
  })
})

describe('a day, a month, and several things', () => {
  it('are in Haitian Creole where Node has only French or English for it', () => {
    expect([dayIn('ht', '2026-12-25'), dayIn('ht', new Date('2027-02-01T23:59:00Z')), monthIn('ht', '2026-08'), monthNamed('ht', 5)]).toEqual(['25 desanm 2026', '1ye fevriye 2027', 'out 2026', 'me'])
    expect([listIn('ht', ['janvye', 'fevriye', 'mas'], 'conjunction'), listIn('ht', ['a', 'b'], 'disjunction'), listIn('ht', ['a'], 'conjunction')]).toEqual(['janvye, fevriye ak mas', 'a oswa b', 'a'])
    expect([dayIn('en', '2026-12-25'), monthIn('es', '2026-08')]).toEqual(['December 25, 2026', 'agosto de 2026'])
  })

  it('leave out the year in a table, but where it is another', () => {
    expect(['2026-12-25', '2025-01-02'].map((day) => dayShort('en', day, 2026))).toEqual(['Dec 25', 'Jan 2, 2025'])
    expect(['2026-02-01', '2025-02-01'].map((day) => dayShort('ht', day, 2026))).toEqual(['1ye fevriye', '1ye fevriye 2025'])
    expect(dayShort('es', '2026-08-03', 2026)).toBe('3 ago')
  })

  it('have each month by a name of its own in every language, and none in another’s', () => {
    const months = (locale: string) => Array.from({ length: 12 }, (_, at) => monthNamed(locale, at + 1))
    for (const locale of LANGUAGE_TAGS) {
      expect(new Set(months(locale)).size, locale).toBe(12)
      if (locale !== 'en') expect(months(locale), locale).not.toContain('January')
    }
  })
})

describe('what hours come to', () => {
  const entries = [entry('2026-12-24', 90), entry('2026-12-01', 60, 'open'), entry('2026-12-01', 600, 'work', new Date()), entry('2026-02-28', 45), entry('2026-01-31', 15, 'open')]

  it('is by kind, by month and by year, and one that was struck counts for nothing', () => {
    expect(minutesOf(entries)).toEqual({ open: 75, work: 135 })
    expect(together(minutesOf(entries))).toBe(210)
    expect(byMonth(entries).map(({ month, minutes, entries: those }) => [month, minutes, those.length])).toEqual([
      ['2026-12', 150, 3],
      ['2026-02', 45, 1],
      ['2026-01', 15, 1],
    ])
    expect(minutesOf([])).toEqual({ open: 0, work: 0 })
  })

  it('is of the month and the year its day has, wherever it is read', () => {
    expect([yearOf('2025-12-31'), monthOf('2025-12-31')]).toEqual([2025, '2025-12'])
    expect(dayNow(Date.parse('2026-01-01T00:00:00Z'))).toBe('2026-01-01')
  })

  it('is said in each language', () => {
    expect(['en', 'es', 'de', 'ht'].map((locale) => lengthIn(locale, 90))).toEqual(['1 hour, 30 minutes', '1 hora y 30 minutos', '1 Stunde, 30 Minuten', '1 èdtan 30 minit'])
    // 12 in Arabic, in Safari as everywhere else, which writes ١٢ where the page doesn't say.
    expect([lengthIn('ar', 750), dayIn('ar', '2026-12-25')]).toEqual(['12 ساعة و30 دقيقة', '25 ديسمبر 2026'])
    expect([0, 45, 60, 1505].map((minutes) => lengthIn('en', minutes))).toEqual(['0 hours', '45 minutes', '1 hour', '25 hours, 5 minutes'])
    for (const locale of LANGUAGE_TAGS) for (const room of ['long', 'narrow'] as const) expect(lengthIn(locale, 210, room), `${locale} ${room}`).toMatch(/[3৩].*(?:30|৩০)/)
  })
})
