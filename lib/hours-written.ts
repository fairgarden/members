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

/** What a clock on this browser's wall says: `2026-12-24T14:30`. */
export const clockHere = (now = new Date()): string => new Date(now.getTime() - now.getTimezoneOffset() * 60_000).toISOString().slice(0, 16)

const CLOCK = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/

/** The latest it can be where they are: what their browser says, unless that is nowhere on Earth, or it says nothing. */
export const latestFor = (told: unknown, now = Date.now()): string => {
  const [first, last] = [-13, 14.25].map((hours) => new Date(now + hours * HOUR_MS).toISOString().slice(0, 16))
  return typeof told === 'string' && CLOCK.test(told) && told >= first && told <= last ? told : last
}

/** The digits of the languages here that have their own, as anybody writes them: ٢, ۲ and ২ are 2. */
const latin = (text: string): string =>
  text.replace(/[\u0660-\u0669\u06F0-\u06F9\u09E6-\u09EF]/g, (digit) => {
    const code = digit.charCodeAt(0)
    return String(code - (code >= 0x9e6 ? 0x9e6 : code >= 0x6f0 ? 0x6f0 : 0x660))
  })

const numberIn = (text: string): number | undefined => {
  const plain = latin(text).trim().replace(/[,\u066B]/, '.')
  return /^(?:\d{1,4}(?:\.\d{0,4})?|\.\d{1,4})$/.test(plain) ? Number(plain) : undefined
}

/** Words as they are kept: on the lines they were written on, without what shows nothing. */
export const wordsOf = (text: string): string => {
  const plain = text.replace(/\r\n?/g, '\n').replace(/[\0-\x08\x0B-\x1F\x7F]/g, '').trim()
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

const isDay = (day: string): boolean => /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(day)) && new Date(day).toISOString().startsWith(day)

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

/** The hours and the minutes of a language that `Intl` has no words for, as of its release 78. */
const OWN: Record<string, { hours: string; minutes: string }> = { ht: { hours: 'èdtan', minutes: 'minit' } }

/** A length of time, as a language says it: “1 hour, 30 minutes”; or where there is little room, “1h 30m”. */
export const lengthIn = (locale: string, minutes: number, room: 'long' | 'narrow' = 'long'): string => {
  const parts = [
    { unit: 'hour', many: Math.floor(minutes / 60) },
    { unit: 'minute', many: Math.round(minutes % 60) },
  ].filter(({ unit, many }) => many > 0 || (unit === 'hour' && minutes < 1))
  const own = room === 'long' ? OWN[locale] : undefined
  if (own) return parts.map(({ unit, many }) => `${many.toLocaleString(locale)} ${unit === 'hour' ? own.hours : own.minutes}`).join(' ')
  return new Intl.ListFormat(locale, { type: 'unit', style: room }).format(parts.map(({ unit, many }) => new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: room }).format(many)))
}

/** For a `time` element: `PT12H30M`. */
export const durationOf = (minutes: number): string => `PT${Math.floor(minutes / 60)}H${Math.round(minutes % 60)}M`

/** A day, or a time of day, as a language writes it: the same wherever it is read. */
export const dayIn = (locale: string, day: string): string => new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`))
export const clockIn = (locale: string, clock: string): string => new Intl.DateTimeFormat(locale, { timeStyle: 'short', timeZone: 'UTC' }).format(new Date(`2000-01-01T${clock}:00Z`))
/** `2026-12`: “December 2026”. */
export const monthIn = (locale: string, month: string): string => new Intl.DateTimeFormat(locale, { month: 'long', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${month}-01T00:00:00Z`))
/** A year, which has no comma in it. */
export const yearIn = (locale: string, year: number): string => new Intl.DateTimeFormat(locale, { year: 'numeric', timeZone: 'UTC' }).format(new Date(Date.UTC(year, 5, 1)))

/** What counts of some entries, by kind: one that was struck does not. */
export const minutesOf = (entries: readonly { minutes: number; kind: HoursKind; struckAt: Date | null }[]): Minutes =>
  entries.reduce((sum, { minutes, kind, struckAt }) => (struckAt ? sum : { ...sum, [kind]: sum[kind] + minutes }), NO_MINUTES)

export const together = ({ open, work }: Minutes): number => open + work

/** Entries by month, in the order they come, each month with what counts of it. */
export const byMonth = <Entry extends { day: string; minutes: number; kind: HoursKind; struckAt: Date | null }>(entries: readonly Entry[]): { month: string; entries: Entry[]; minutes: number }[] => {
  const months = new Map<string, Entry[]>()
  for (const entry of entries) months.set(monthOf(entry.day), [...(months.get(monthOf(entry.day)) ?? []), entry])
  return [...months].map(([month, those]) => ({ month, entries: those, minutes: together(minutesOf(those)) }))
}
