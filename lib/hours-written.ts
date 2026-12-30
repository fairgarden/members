import { formattingLocale } from '@fairgarden/localization/locale'
import { chosenIn } from './chosen.ts'
import { isSeen } from './names.ts'

/**
 * Volunteer hours as somebody writes them down, and as they are read back.
 * Free of anything that only runs on the server: the form is a browser's too.
 *
 * A day and a time are as on a calendar and a clock on the wall where it was:
 * no time zone is asked for, kept or gone by.
 */

/** Keeping the space open for others, or any other work. */
export const KINDS = ['open', 'work'] as const
export type HoursKind = (typeof KINDS)[number]

/** What the documents ask is told apart by these too. */
export type Minutes = Record<HoursKind, number>
export const NO_MINUTES: Minutes = { open: 0, work: 0 }

/** An entry, as it is kept. */
export interface Written {
  /** `2026-12-24`. */
  day: string
  /** `14:30`, or null where they did not say. */
  startedAt: string | null
  minutes: number
  kind: HoursKind
  what: string
}

/** The boxes of the form, down the page: as typed. */
export const BOXES = ['what', 'hours', 'minutes', 'day', 'start', 'kind'] as const
export type Box = (typeof BOXES)[number]
export type Typed = Record<Box, string>

/** An empty form: other work is picked already. */
export const BLANK: Typed = { day: '', start: '', hours: '', minutes: '', what: '', kind: 'work' }

/** Why a box can't be taken as it is. */
export type Wrong = 'missing' | 'unread' | 'long-ago' | 'future' | 'too-long' | 'past-midnight'
export type Wrongs = Partial<Record<Box, Wrong>>

export const MOST_MINUTES = 24 * 60
export const LONGEST_WHAT = 500
export const LONGEST_REASON = 300
/** The heading of the form, for a link to it. */
export const LOG_ID = 'log-hours'
/** Nobody logs from before: a year of two digits is a slip. */
export const FIRST_YEAR = 2000

/** How long somebody has to say whether they were there. The same for how long it is said over their hours that one was struck. */
export const ASKED_DAYS = 60

const HOUR_MS = 60 * 60 * 1000
/** What is over when somebody writes it down, by a clock that is not quite theirs, rounded up. */
const ROUNDED = 30

export const yearOf = (day: string): number => Number(day.slice(0, 4))
export const monthOf = (day: string): string => day.slice(0, 7)

/** The day this service goes by for which year and month it is: it knows no other clock than its own. */
export const dayNow = (now = Date.now()): string => new Date(now).toISOString().slice(0, 10)

/** Which year it is here, on every page, for what its forms are about and in what is kept: the one place that says it. */
export const yearNow = (now = Date.now()): number => yearOf(dayNow(now))

/** What a clock on this browser's wall says: `2026-12-24T14:30`. */
export const clockHere = (now = new Date()): string => new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

const CLOCK = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

/** The latest it can be where they are: what their browser says, unless that is nowhere on Earth, or it says nothing. */
export const latestFor = (told: unknown, now = Date.now()): string => {
  const [first, last] = [-13, 14.25].map((hours) => new Date(now + hours * HOUR_MS).toISOString().slice(0, 16))
  return typeof told === 'string' && CLOCK.test(told) && told >= first && told <= last ? told : last
}

/** The digits of the languages here that have their own, as anybody writes them: ٢, ۲ and ২ are 2. */
export const latin = (text: string): string =>
  text.replace(/[\u0660-\u0669\u06F0-\u06F9\u09E6-\u09EF]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code - (code >= 0x9e6 ? 0x9e6 : code >= 0x6f0 ? 0x6f0 : 0x660))
  })

const numberIn = (text: string): number | undefined => {
  const plain = latin(text).trim().replace(/[,\u066B]/, '.')
  return /^(?:\d{1,4}(?:\.\d{0,4})?|\.\d{1,4})$/.test(plain) ? Number(plain) : undefined
}

/** Words as they are kept: on the lines they were written on, without what shows nothing, or turns the direction of what comes after it. */
export const wordsOf = (text: string): string => {
  const plain = text.replace(/\r\n?/g, '\n').replace(/[\0-\x08\x0B-\x1F\x7F\u202A-\u202E\u2066-\u2069]/g, '').trim()
  return isSeen(plain) ? plain : ''
}

export const typedIn = (form: FormData): Typed => {
  const said = (box: Box) => String(form.get(box) ?? '').slice(0, 4000)
  return { day: said('day'), start: said('start'), hours: said('hours'), minutes: said('minutes'), what: said('what'), kind: KINDS.find((kind) => chosenIn(form, 'kind').includes(kind)) ?? 'work' }
}

/** How long, of the two boxes that say it. */
export const minutesIn = ({ hours, minutes }: Pick<Typed, 'hours' | 'minutes'>): { minutes: number } | { wrong: Wrongs } => {
  if (!hours.trim() && !minutes.trim()) return { wrong: { hours: 'missing' } }
  const [h, m] = [hours, minutes].map((box) => (box.trim() ? numberIn(box) : 0))
  if (h === undefined) return { wrong: { hours: 'unread' } }
  if (m === undefined) return { wrong: { minutes: 'unread' } }
  const all = Math.round(h * 60 + m)
  return all === 0 ? { wrong: { hours: 'missing' } } : all > MOST_MINUTES ? { wrong: { hours: 'too-long' } } : { minutes: all }
}

const minutesAt = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))

export const isDay = (day: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day)

/** The day somebody worked and for how long, against what the clock says where they are. */
export const whenWrong = (day: string, startedAt: string | null, minutes: number, latest: string): Wrongs => {
  const start = startedAt ? minutesAt(startedAt) : 0
  if (start + minutes > MOST_MINUTES) return { hours: 'past-midnight' }
  if (day > latest.slice(0, 10)) return { day: 'future' }
  if (day < latest.slice(0, 10)) return {}
  const now = minutesAt(latest.slice(11))
  return startedAt && start > now ? { start: 'future' } : start + minutes > now + ROUNDED ? { hours: 'future' } : {}
}

/** An entry out of a form, or which boxes to look at again and why. `latest` is what `latestFor` says. */
export const writtenIn = (typed: Typed, latest: string): { entry: Written } | { wrong: Wrongs } => {
  const [day, start, what] = [typed.day.trim(), typed.start.trim().slice(0, 5), wordsOf(typed.what)]
  const long = minutesIn(typed)
  const wrong: Wrongs = {
    ...(!day ? { day: 'missing' as const } : !isDay(day) ? { day: 'unread' as const } : yearOf(day) < FIRST_YEAR ? { day: 'long-ago' as const } : {}),
    ...(start && !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) ? { start: 'unread' as const } : {}),
    ...('wrong' in long ? long.wrong : {}),
    ...(!what ? { what: 'missing' as const } : what.length > LONGEST_WHAT ? { what: 'too-long' as const } : {}),
  }
  const minutes = 'minutes' in long ? long.minutes : 0
  const startedAt = start || null
  const all = wrong.day || wrong.start ? wrong : { ...whenWrong(day, startedAt, minutes, latest), ...wrong }
  return Object.keys(all).length > 0 ? { wrong: all } : { entry: { day, startedAt, minutes, kind: typed.kind as HoursKind, what } }
}

/** An entry as the form has it. */
export const typedOf = ({ day, startedAt, minutes, kind, what }: Written): Typed => ({ day, start: startedAt ?? '', ...lengthTyped(minutes), what, kind })

export const lengthTyped = (minutes: number): Pick<Typed, 'hours' | 'minutes'> => ({ hours: String(Math.floor(minutes / 60)), minutes: String(minutes % 60) })

export const isSameTyped = (one: Typed, other: Typed): boolean => BOXES.every((box) => one[box] === other[box])

/** The words of a language that `Intl` has none for, as of its release 78: it writes another instead. */
const OWN: Record<string, { hours: string; minutes: string; months: readonly string[]; /** The day of a month: the first has a name of its own. */ day: (nth: number) => string; conjunction: string; disjunction: string }> = {
  ht: {
    hours: 'èdtan',
    minutes: 'minit',
    months: ['janvye', 'fevriye', 'mas', 'avril', 'me', 'jen', 'jiyè', 'out', 'septanm', 'oktòb', 'novanm', 'desanm'],
    day: (nth) => (nth === 1 ? '1ye' : String(nth)),
    conjunction: 'ak',
    disjunction: 'oswa',
  },
}

/** A length of time, as a language says it: “1 hour, 30 minutes”; or where there is little room, “1h 30m”. */
export const lengthIn = (locale: string, minutes: number, room: 'long' | 'narrow' = 'long'): string => {
  const parts = [
    { unit: 'hour', many: Math.floor(minutes / 60) },
    { unit: 'minute', many: Math.round(minutes % 60) },
  ].filter(({ unit, many }) => many > 0 || (unit === 'hour' && minutes < 1))
  const own = room === 'long' ? OWN[locale] : undefined
  if (own) return parts.map(({ unit, many }) => `${many.toLocaleString(formattingLocale(locale))} ${unit === 'hour' ? own.hours : own.minutes}`).join(' ')
  return new Intl.ListFormat(locale, { type: 'unit', style: room }).format(parts.map(({ unit, many }) => new Intl.NumberFormat(formattingLocale(locale), { style: 'unit', unit, unitDisplay: room }).format(many)))
}

/** For a `time` element: `PT12H30M`. */
export const durationOf = (minutes: number): string => `PT${Math.floor(minutes / 60)}H${Math.round(minutes % 60)}M`

const formats = new Map<string, Intl.DateTimeFormat>()
/** Made once: a list has a day for each member in it. */
const formatOf = (locale: string, options: Intl.DateTimeFormatOptions): Intl.DateTimeFormat => {
  const key = JSON.stringify([locale, options])
  const format = formats.get(key) ?? new Intl.DateTimeFormat(formattingLocale(locale), { ...options, timeZone: 'UTC' })
  formats.set(key, format)
  return format
}

/** A day, `2026-12-25`, or the one something was on, as a language writes it: “December 25, 2026”, and the same wherever it is read. Every date on a page is written by these. */
export const dayIn = (locale: string, day: string | Date): string => {
  const date = new Date(day)
  const own = OWN[locale]
  return own ? `${own.day(date.getUTCDate())} ${own.months[date.getUTCMonth()]} ${date.getUTCFullYear()}` : formatOf(locale, { dateStyle: 'long' }).format(date)
}
/** The same where there is little room, as in a table: “Dec 25”, with its year where that is not `year`. */
export const dayShort = (locale: string, day: string, year: number): string => {
  const date = new Date(day)
  const isOther = yearOf(day) !== year
  const own = OWN[locale]
  return own ? `${own.day(date.getUTCDate())} ${own.months[date.getUTCMonth()]}${isOther ? ` ${date.getUTCFullYear()}` : ''}` : formatOf(locale, { month: 'short', day: 'numeric', ...(isOther ? { year: 'numeric' as const } : {}) }).format(date)
}
const clockAt = (clock: string) => new Date(`2000-01-01T${clock}:00Z`)
export const clockIn = (locale: string, clock: string): string => formatOf(locale, { timeStyle: 'short' }).format(clockAt(clock))
/** From when to when on one day: “6:30 – 7:30 PM”. */
export const clocksIn = (locale: string, from: string, to: string): string => formatOf(locale, { timeStyle: 'short' }).formatRange(clockAt(from), clockAt(to))
/** `2026-12`, or the month something was in: “December 2026”. */
export const monthIn = (locale: string, month: string | Date): string => {
  const date = new Date(month)
  const own = OWN[locale]
  return own ? `${own.months[date.getUTCMonth()]} ${date.getUTCFullYear()}` : formatOf(locale, { month: 'long', year: 'numeric' }).format(date)
}
/** A month by its name, January as 1, as it stands alone. */
export const monthNamed = (locale: string, month: number): string => OWN[locale]?.months[month - 1] ?? formatOf(locale, { month: 'long' }).format(new Date(Date.UTC(2001, month - 1, 15)))
/** The same in short, where there is little room: “Apr”. */
export const monthShort = (locale: string, month: number): string => OWN[locale]?.months[month - 1] ?? formatOf(locale, { month: 'short' }).format(new Date(Date.UTC(2001, month - 1, 15)))

/** What somebody wrote, or goes by, between what it is put in, so that where it is written the other way it moves nothing beside it. */
export const isolated = (theirs: string): string => `\u2068${theirs}\u2069`

/** Several, one after another: “April, May, and June”. */
export const listIn = (locale: string, words: readonly string[], type: 'conjunction' | 'disjunction' = 'conjunction'): string => {
  const own = OWN[locale]
  if (!own) return new Intl.ListFormat(locale, { type }).format(words)
  return [words.slice(0, -1).join(', '), words.at(-1)].filter(Boolean).join(` ${own[type]} `)
}
/** A year, which has no comma in it. */
export const yearIn = (locale: string, year: number): string => formatOf(locale, { year: 'numeric' }).format(new Date(Date.UTC(year, 5, 1)))

/** What counts of some entries, by kind: one that was struck does not. */
export const minutesOf = (entries: readonly { minutes: number; kind: HoursKind; struckAt: Date | null }[]): Minutes =>
  entries.reduce((sum, { minutes, kind, struckAt }) => (struckAt ? sum : { ...sum, [kind]: sum[kind] + minutes }), NO_MINUTES)

export const together = ({ open, work }: Minutes): number => open + work
export const sumOf = (all: readonly Minutes[]): Minutes => all.reduce((sum, { open, work }) => ({ open: sum.open + open, work: sum.work + work }), NO_MINUTES)

/** Entries by month, in the order they come, each month with what counts of it. */
export const byMonth = <Entry extends { day: string; minutes: number; kind: HoursKind; struckAt: Date | null }>(entries: readonly Entry[]): { month: string; entries: Entry[]; minutes: number }[] => {
  const months = new Map<string, Entry[]>()
  for (const entry of entries) months.set(monthOf(entry.day), [...(months.get(monthOf(entry.day)) ?? []), entry])
  return [...months].map(([month, those]) => ({ month, entries: those, minutes: together(minutesOf(those)) }))
}
