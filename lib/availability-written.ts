import { chosenIn, isAsked } from './chosen.ts'
import { latin } from './hours-written.ts'

/**
 * When somebody is usually free, as they say it, and as it is read back. Free
 * of anything that only runs on the server: the form is a browser's too.
 *
 * A time is as on a clock on the wall where the organization is. No time zone
 * is asked for, kept or gone by, and none is worked out.
 */

/** A week as it is counted here, from its first working day. */
export const DAYS = ['monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday', 'sunday'] as const
export type Day = (typeof DAYS)[number]
const WEEKDAYS = DAYS.slice(0, 5)

/** What somebody can be asked to come to by these. */
export const PURPOSES = ['meetings', 'volunteering'] as const
export type Purpose = (typeof PURPOSES)[number]

/** Free on each of these days, from one time to another: `18:00`, and `24:00` for midnight at the end of a day. */
export interface Stretch {
  days: Day[]
  from: string
  to: string
}

/** The parts of a day, one right after the other: whoever picks all three of a day is free from the first to the last. */
export const PARTS = {
  mornings: { from: '08:00', to: '12:00' },
  afternoons: { from: '12:00', to: '18:00' },
  evenings: { from: '18:00', to: '21:00' },
} as const
export type Part = keyof typeof PARTS
export const PART_NAMES = Object.keys(PARTS) as Part[]

/** The days that have an answer of their own to each of those. */
export const PARTED = { weekday: WEEKDAYS, saturday: ['saturday'], sunday: ['sunday'] } as const satisfies Record<string, readonly Day[]>
export type Parted = keyof typeof PARTED
export const PARTED_NAMES = Object.keys(PARTED) as Parted[]

/**
 * What most people say, each by a name: `weekday-evenings`. The name is what
 * is kept, so what one stands for never changes: they were told it as they
 * picked it. Another time of day is another name.
 */
export type Usual = `${Parted}-${Part}`
export const USUAL: Readonly<Record<Usual, Stretch>> = Object.fromEntries(PARTED_NAMES.flatMap((of) => PART_NAMES.map((part) => [`${of}-${part}`, { days: [...PARTED[of]], ...PARTS[part] }]))) as Record<Usual, Stretch>
const isUsual = (value: string): value is Usual => Object.hasOwn(USUAL, value)

/** Some times, one way of saying them or the other. */
export interface Times {
  /** What they picked of what most people say. */
  usual: Usual[]
  /** The times they wrote down themselves. */
  times: Stretch[]
}

/** What somebody said, as it is kept. */
export interface Said extends Times {
  /** What they said it for. */
  purposes: Purpose[]
  /** Their times for volunteering, where those are other ones. The rest are for meetings then, and otherwise for both. */
  volunteering?: Times
}

/** All of them. */
export const stretchesOf = ({ usual, times }: Times): Stretch[] => [...usual.map((one) => USUAL[one]), ...times]

/** One time somebody writes down, as typed. */
export interface TypedTime {
  days: string[]
  from: string
  to: string
}
export interface TypedTimes {
  usual: string[]
  times: TypedTime[]
}
export interface Typed extends TypedTimes {
  purposes: string[]
  /** They ticked that their times for volunteering are other ones. */
  isOther: boolean
  /** Those, where they were asked for them. What is in here while `isOther` is not ticked is let go once the form is saved. */
  volunteering?: TypedTimes
}

export const BLANK_TIME: TypedTime = { days: [], from: '', to: '' }
/** An empty form: they are asked for both, at the same times, unless they say otherwise. */
export const BLANK: Typed = { usual: [], times: [], purposes: [...PURPOSES], isOther: false }

/** More times of their own than anybody has. */
export const MOST_TIMES = 14

/** The two that a form can ask for, by what their boxes begin with: the times there always are, and other ones for volunteering. */
export const SETS = ['', 'volunteer-'] as const
export type SetOf = (typeof SETS)[number]
export const OTHER = SETS[1]

/** The boxes of one time, by which one it is. */
export const boxOf = (of: SetOf, box: keyof TypedTime, nth: number): string => `${of}${box}-${nth}`
export const usualBox = (of: SetOf): string => `${of}usual`
export const PURPOSE_BOX = 'purposes'
export const OTHER_BOX = 'other-times'
/** What that box is sent as, ticked. */
export const TICKED = 'yes'

const timesTypedIn = (form: FormData, of: SetOf): TypedTimes => {
  const said = (name: string) => String(form.get(name) ?? '').trim().slice(0, 40)
  return {
    usual: chosenIn(form, usualBox(of)).slice(0, 20),
    times: Array.from({ length: MOST_TIMES }, (_, nth) => (form.has(boxOf(of, 'from', nth)) ? [{ days: chosenIn(form, boxOf(of, 'days', nth)).slice(0, 20), from: said(boxOf(of, 'from', nth)), to: said(boxOf(of, 'to', nth)) }] : [])).flat(),
  }
}

export const typedIn = (form: FormData): Typed => {
  const volunteering = timesTypedIn(form, OTHER)
  return {
    ...timesTypedIn(form, ''),
    purposes: isAsked(form, PURPOSE_BOX) ? chosenIn(form, PURPOSE_BOX).slice(0, 5) : [],
    isOther: chosenIn(form, OTHER_BOX).includes(TICKED),
    // There is always one time to fill in, where the form has them.
    ...(volunteering.times.length > 0 ? { volunteering } : {}),
  }
}

/** What a button of the form does other than save, by what it is sent as: gives another time to fill in, or takes one away. */
export const DO = 'do'
export const adding = (of: SetOf): string => `${of}add`
export const without = (of: SetOf, nth: number): string => `${of}without-${nth}`

/** A form to be drawn again, and not saved: with what is in it, and the box to be at. */
export interface Drawn {
  typed: Typed
  opensAt?: string
}

const timesAfter = (typed: TypedTimes, of: SetOf, did: unknown): { times: TypedTimes; opensAt: string } | undefined => {
  const nth = typed.times.findIndex((_, index) => did === without(of, index))
  if (did !== adding(of) && nth < 0) return undefined
  const times = did === adding(of) ? [...(typed.times.length > 0 ? typed.times : [BLANK_TIME]), BLANK_TIME].slice(0, MOST_TIMES) : typed.times.filter((_, index) => index !== nth)
  return { times: { ...typed, times }, opensAt: boxOf(of, 'from', Math.max(0, times.length - 1)) }
}

/**
 * The form once that is done; undefined for a button that saves. One that
 * would save, of somebody who ticked that they have other times for
 * volunteering and was not asked for them yet, asks for those first, filled in
 * with the times there are: only a page with no JavaScript sends that.
 */
export const afterDoing = (typed: Typed, did: unknown): Drawn | undefined => {
  const { volunteering, ...first } = typed
  const after = timesAfter({ usual: first.usual, times: first.times }, '', did)
  if (after) return { typed: { ...typed, ...after.times }, opensAt: after.opensAt }
  const other = volunteering && timesAfter(volunteering, OTHER, did)
  if (other) return { typed: { ...typed, volunteering: other.times }, opensAt: other.opensAt }
  return typed.isOther && !volunteering ? { typed: { ...typed, volunteering: { usual: typed.usual, times: typed.times } } } : undefined
}

/** Why something can't be taken as it is. */
export type Wrong = 'missing' | 'unread' | 'half-hour' | 'before'
/** By the box: `from-0`, `volunteer-days-2`, `purposes`; or `usual`, where they said no time at all. */
export type Wrongs = Record<string, Wrong>

const CLOCK = /^([01]?\d|2[0-3]):([0-5]\d)(?::00)?$/
const MIDNIGHT = '24:00'

/** A time as a box has it, by the clock: `18:30`. */
const clockOf = (typed: string): string | Wrong => {
  if (!typed) return 'missing'
  const [, hour, minute] = CLOCK.exec(latin(typed)) ?? []
  return hour === undefined ? 'unread' : Number(minute) % 30 !== 0 ? 'half-hour' : `${hour.padStart(2, '0')}:${minute}`
}

const isClock = (read: string): boolean => read.includes(':')
export const isBlank = ({ days, from, to }: TypedTime): boolean => days.length === 0 && !from && !to

const timesSaidIn = (typed: TypedTimes, of: SetOf, isNeeded: boolean): { said: Times; wrong: Wrongs } => {
  const wrong: Wrongs = {}
  const times: Stretch[] = []
  typed.times.forEach((time, nth) => {
    if (isBlank(time)) return
    const days = DAYS.filter((day) => time.days.includes(day))
    const [from, until] = [clockOf(time.from), clockOf(time.to)]
    // Midnight is where a day ends, for whoever is free until then.
    const to = until === '00:00' ? MIDNIGHT : until
    if (days.length === 0) wrong[boxOf(of, 'days', nth)] = 'missing'
    if (!isClock(from)) wrong[boxOf(of, 'from', nth)] = from as Wrong
    if (!isClock(to)) wrong[boxOf(of, 'to', nth)] = to as Wrong
    else if (isClock(from) && to <= from) wrong[boxOf(of, 'to', nth)] = 'before'
    times.push({ days, from, to })
  })
  const usual = (Object.keys(USUAL) as Usual[]).filter((one) => typed.usual.includes(one))
  if (isNeeded && usual.length === 0 && times.length === 0) wrong[usualBox(of)] = 'missing'
  return { said: { usual, times }, wrong }
}

/** Whether somebody is free at the same half hours by both, however they said it. */
export const isSameTimes = (one: Times, other: Times): boolean => halvesOf(one) === halvesOf(other)

/**
 * What somebody said, out of a form; or which boxes to look at again, and why.
 * A time with nothing in it is none. Of two sets, each has to have a time in
 * it, but for one that nobody would ask them by; and two that come to the same
 * are one.
 */
export const saidIn = (typed: Typed): { said: Said } | { wrong: Wrongs } => {
  const purposes = PURPOSES.filter((one) => typed.purposes.includes(one))
  const other = typed.isOther ? typed.volunteering : undefined
  const isFor = (purpose: Purpose) => purposes.length === 0 || purposes.includes(purpose)
  const first = timesSaidIn(typed, '', !other || isFor('meetings'))
  const second = other && timesSaidIn(other, OTHER, isFor('volunteering'))
  const wrong: Wrongs = { ...first.wrong, ...(purposes.length === 0 ? { [PURPOSE_BOX]: 'missing' } : {}), ...second?.wrong }
  if (Object.keys(wrong).length > 0) return { wrong }
  return { said: { ...first.said, purposes, ...(second && !isSameTimes(first.said, second.said) ? { volunteering: second.said } : {}) } }
}

const typedTimesOf = ({ usual, times }: Times): TypedTimes => ({
  usual: usual.filter(isUsual),
  times: times.map(({ days, from, to }) => ({ days: [...days], from, to: to === MIDNIGHT ? '00:00' : to })),
})
/** What is kept, as the form has it. */
export const typedOf = ({ purposes, volunteering, ...first }: Said): Typed => ({
  ...typedTimesOf(first),
  purposes: [...purposes],
  isOther: volunteering !== undefined,
  ...(volunteering ? { volunteering: typedTimesOf(volunteering) } : {}),
})

const sorted = (list: readonly string[]) => [...list].sort().join()
/** Some times as they are typed, whatever is blank in them. */
const written = ({ usual, times }: TypedTimes = { usual: [], times: [] }) => [sorted(usual), ...times.filter((time) => !isBlank(time)).map(({ days, from, to }) => `${sorted(days)} ${from} ${to}`)].join('|')
/** Whether two forms say the same, whatever is blank in either, and whatever would be let go. */
export const isSameTyped = (one: Typed, other: Typed): boolean =>
  sorted(one.purposes) === sorted(other.purposes) && one.isOther === other.isOther && written(one) === written(other) && (!one.isOther || written(one.volunteering) === written(other.volunteering))

/** The days of the week in a language that `Intl` has none for, as of its release 78: it writes another instead. */
const OWN: Record<string, readonly string[]> = { ht: ['lendi', 'madi', 'mèkredi', 'jedi', 'vandredi', 'samdi', 'dimanch'] }

/** A day of the week by its name. */
export const dayNamed = (locale: string, day: Day): string => {
  const nth = DAYS.indexOf(day)
  // The first of 2001 was a Monday.
  return OWN[locale]?.[nth] ?? new Intl.DateTimeFormat(locale, { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2001, 0, 1 + nth)))
}

/*
 * The map of a week: at each half hour of each day, how many are free from
 * then on, and for how long. What comes out of here has nobody in it.
 */

const HALVES = 48
/** The longest that anybody asks about: eight hours. */
export const MOST_MINUTES = 8 * 60
const MOST_HALVES = MOST_MINUTES / 30

const halfOf = (clock: string): number => Number(clock.slice(0, 2)) * 2 + (Number(clock.slice(3, 5)) >= 30 ? 1 : 0)
const clockAt = (minutes: number): string => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
const minutesAt = (clock: string): number => Number(clock.slice(0, 2)) * 60 + Number(clock.slice(3, 5))

/** By the day and the half hour something would start at, how many are free for one half hour from then, for two, and so on up to `MOST_MINUTES`. */
export type WeekMap = Record<Day, number[][]>

/** Each half hour of a day, and whether somebody is free then. */
const freeOn = (stretches: readonly Stretch[], day: Day): boolean[] => {
  const isFree = new Array<boolean>(HALVES).fill(false)
  for (const { days, from, to } of stretches) if (days.includes(day)) isFree.fill(true, halfOf(from), halfOf(to))
  return isFree
}

/** Every half hour that somebody is free in, however they said it: the same for the same ones. */
export const halvesOf = (times: Times): string => DAYS.map((day) => freeOn(stretchesOf(times), day).map(Number).join('')).join(' ')

/** How many of these people are free when. */
export const mapOf = (people: readonly Stretch[][]): WeekMap => {
  const map = Object.fromEntries(DAYS.map((day) => [day, Array.from({ length: HALVES }, (): number[] => [])])) as WeekMap
  for (const stretches of people) {
    for (const day of DAYS) {
      const isFree = freeOn(stretches, day)
      // From the last half hour back: free now, and for as long as from the next one on.
      let long = 0
      for (let start = HALVES - 1; start >= 0; start -= 1) {
        long = isFree[start] ? Math.min(long + 1, MOST_HALVES) : 0
        for (let halves = 0; halves < long; halves += 1) map[day][start][halves] = (map[day][start][halves] ?? 0) + 1
      }
    }
  }
  return map
}

/** A time something could be held at, and how many are free for all of it. */
export interface Slot {
  day: Day
  starts: string
  free: number
}
export interface Suggestion extends Slot {
  ends: string
}

/** Every half hour of the week that something this long could start at, between two times of day. */
export const slotsIn = (map: WeekMap, { minutes, from, to }: { minutes: number; from: string; to: string }): Slot[] => {
  const halves = Math.ceil(minutes / 30)
  const [first, last] = [Math.ceil(minutesAt(from) / 30), Math.floor((minutesAt(to) - minutes) / 30)]
  return DAYS.flatMap((day) => Array.from({ length: Math.max(0, last - first + 1) }, (_, at) => ({ day, starts: clockAt((first + at) * 30), free: map[day][first + at]?.[halves - 1] ?? 0 })))
}

/** How many are suggested, and how far apart two on one day start. */
const SUGGESTED = 3
const APART_MINUTES = 120

const isWeekdayEvening = ({ day, starts }: Slot): boolean => (WEEKDAYS as readonly Day[]).includes(day) && starts >= PARTS.evenings.from

/** The best there are: where the most are free; of several, the evening of a weekday, then a day that is not suggested yet, then the earliest. None that nobody can come to. */
export const suggestedIn = (slots: readonly Slot[], minutes: number): Suggestion[] => {
  const best: Slot[] = []
  while (best.length < SUGGESTED) {
    const isOnNewDay = ({ day }: Slot) => !best.some((one) => one.day === day)
    const left = slots.filter((slot) => slot.free > 0 && best.every((one) => one.day !== slot.day || Math.abs(minutesAt(one.starts) - minutesAt(slot.starts)) >= APART_MINUTES))
    // In the order of the week and the clock already, which is what is left to go by.
    const [next] = [...left].sort((one, other) => other.free - one.free || Number(isWeekdayEvening(other)) - Number(isWeekdayEvening(one)) || Number(isOnNewDay(other)) - Number(isOnNewDay(one)) || (one.starts < other.starts ? -1 : one.starts > other.starts ? 1 : 0))
    if (!next) break
    best.push(next)
  }
  return best.map((slot) => ({ ...slot, ends: clockAt(minutesAt(slot.starts) + minutes) }))
}
