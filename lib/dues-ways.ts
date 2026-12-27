import type { Amount, DuesState } from './dues-written.ts'
import { listIn, monthNamed } from './hours-written.ts'

/**
 * The ways the documents offer to pay a year's dues, the parts each has, and
 * how somebody stands who pays by one. Free of anything that only runs on the
 * server, and of what is asked of the documents: `policy.ts` does that.
 */

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december']

export interface Way {
  /** What the documents call it among their terms. */
  id: string
  /** All at once. `months` is then when, where they say so. */
  isWhole: boolean
  /** The months it has a part in, January as 1, in the order of the year. */
  months: number[]
  /** What a part comes to in thousandths, where the documents say. */
  amount: number | null
}

export const thousandthsOf = (amount: unknown): number | null => (typeof amount === 'number' && Number.isFinite(amount) && amount >= 0 ? Math.round(amount * 1000) : null)

/** One of the documents' schedules, by its shape. Nothing for what is not by the month or once a year: that is only words here. */
const wayIn = (id: string, value: unknown, amount: unknown): Way | undefined => {
  if (typeof value !== 'object' || value === null) return undefined
  const { every, unit, months } = value as Record<string, unknown>
  if (typeof every !== 'number' || !Number.isInteger(every) || every < 1) return undefined
  if (months !== undefined && (!Array.isArray(months) || months.length === 0 || !months.every((month) => MONTHS.includes(month as string)))) return undefined
  const named = months && [...new Set((months as string[]).map((month) => MONTHS.indexOf(month) + 1))].sort((one, other) => one - other)
  const way = { id, amount: thousandthsOf(amount) }
  if (unit === 'year') return every === 1 ? { ...way, isWhole: true, months: named ?? [] } : undefined
  if (unit !== 'month' || every > 12) return undefined
  // Every so many months from the first that is named, and of those the named ones; with none named, at the end of each: a quarter ends in March.
  const parts = named ? named.filter((month) => (month - named[0]) % every === 0) : 12 % every === 0 ? MONTHS.map((_, at) => at + 1).filter((month) => month % every === 0) : []
  return parts.length === 0 ? undefined : { ...way, isWhole: parts.length === 1, months: parts }
}

/** Every way there is among the terms of the documents, all at once first, and then the one with the most parts. */
export const waysIn = (terms: Record<string, unknown>): Way[] =>
  Object.entries(terms)
    .flatMap(([id, value]) => wayIn(id, value, terms[`${id}-amount`]) ?? [])
    .sort((one, other) => Number(other.isWhole) - Number(one.isWhole) || other.months.length - one.months.length || (one.id < other.id ? -1 : 1))

/** What the documents say the year comes to: null where they have no one amount for it. */
export interface YearsAmount {
  yearly: number | null
  currency: string | null
}

/** A way as the documents had it when somebody took it, or paid by it: its months, and what was asked. The year is judged by these, whatever the documents offer later. */
export interface KeptWay extends Way, YearsAmount {}

export const keptAs = ({ id, isWhole, months, amount }: Way, { yearly, currency }: YearsAmount): KeptWay => ({ id, isWhole, months, amount, yearly, currency })

/** What the way somebody pays by is sent as, where it isn't among those there are now. No term of the documents has a dot in it. */
export const PRESENT_WAY = '.present'

/** The same parts of the same way, whatever they come to. */
export const isSameWay = (one: Way, other: Way): boolean => one.id === other.id && one.isWhole === other.isWhole && String(one.months) === String(other.months)

/**
 * The way somebody pays a year by: the one that was picked for them, or else
 * the one they were on as something that still counts was last recorded, each
 * as it was then; and with neither, the only one there is now, or all at once.
 * None where they have yet to pick.
 */
export const wayFor = (now: readonly KeptWay[], picked: KeptWay | null, records: readonly Told[] = []): KeptWay | undefined =>
  picked ??
  standingOf(records.toSorted((one, other) => one.nth - other.nth)).findLast(({ record: { way, state } }) => way && state !== 'none')?.record.way ??
  (now.length === 1 ? now[0] : now.find(({ isWhole }) => isWhole))

/** The months from one to another without a gap, over the new year as well: “November to February”. */
export const spanOf = (months: readonly number[]): { from: number; to: number } | undefined => {
  const starts = months.filter((month) => !months.includes(month === 1 ? 12 : month - 1))
  if (months.length < 3 || starts.length !== 1) return undefined
  const [from] = starts
  return { from, to: ((from + months.length - 2) % 12) + 1 }
}

/** Some months by their names: “April, May, and June”. */
export const monthsNamed = (locale: string, months: readonly number[], type: 'conjunction' | 'disjunction' = 'conjunction'): string => listIn(locale, months.map((month) => monthNamed(locale, month)), type)

/** The month somebody joined in, where that was in this year. */
const joinedIn = (year: number, joinedAt: Date): number => (joinedAt.getUTCFullYear() === year ? joinedAt.getUTCMonth() + 1 : 1)

/** The parts of a year somebody pays by a way: from the month they joined in on. */
export const partsOf = (way: Way | undefined, year: number, joinedAt: Date): number[] => (way && !way.isWhole ? way.months.filter((month) => month >= joinedIn(year, joinedAt)) : [])

/** The smallest there is of a currency, in thousandths: a cent, or a whole yen. */
const smallestOf = (currency: string | null): number => 10 ** Math.max(0, 3 - (currency ? (new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2) : 2))

/**
 * What each part comes to: what the documents say of one, or the year's
 * divided, where the last takes what is left over. Of somebody who joined in
 * the course of the year the documents say in words what they pay, and so
 * nothing is divided for them.
 */
export const amountsOf = ({ amount, months, yearly, currency }: KeptWay, parts: readonly number[]): (Amount | null)[] => {
  if (amount !== null) return parts.map(() => ({ thousandths: amount, currency }))
  if (yearly === null || parts.length !== months.length) return parts.map(() => null)
  const smallest = smallestOf(currency)
  const each = Math.floor(yearly / parts.length / smallest) * smallest
  return parts.map((_, at) => ({ thousandths: at < parts.length - 1 ? each : yearly - each * (parts.length - 1), currency }))
}

/** What was recorded, as far as how somebody stands goes by it: `months` is null for the whole year. */
export interface Told {
  nth: number
  state: DuesState
  months: readonly number[] | null
  /** The way they were on as it was recorded. */
  way?: KeptWay | null
}

/** How much, as it was written, and what that reads as where it is a number. */
export interface Paid {
  amount: string | null
  thousandths: number | null
  currency: string | null
}

/**
 * What counts now of all that was recorded: of each month, and of the year as
 * one, the last. The whole year goes over every part recorded before it; taken
 * back, those are there again.
 */
const countingIn = <Record extends Told>(records: readonly Record[]) => {
  let year: Record | undefined
  const months = new Map<number, Record>()
  for (const record of records.toSorted((one, other) => one.nth - other.nth)) {
    if (record.months === null) year = record.state === 'none' ? undefined : record
    else for (const month of record.months) months.set(month, record)
  }
  const at = (month: number): Record | undefined => {
    const own = months.get(month)
    return year && (!own || year.nth > own.nth) ? year : own
  }
  return { year, months, at }
}

/** Those of the records that still count, each with how many of its months do. A whole year is one. */
export const standingOf = <Record extends Told>(records: readonly Record[]): { record: Record; share: number }[] => {
  const { year, at } = countingIn(records)
  return records.flatMap((record) => {
    const share = record.months === null ? Number(record === year) : record.months.filter((month) => at(month) === record).length / record.months.length
    return share > 0 ? [{ record, share }] : []
  })
}

/** What the records that count say of money. One for several months, one of which was recorded anew, counts for the others alone. */
export const paidOf = (records: readonly (Told & Paid)[]): (Paid & { state: DuesState })[] =>
  standingOf(records)
    .filter(({ record }) => record.state !== 'none' && (record.amount !== null || record.state === 'paid' || record.state === 'part'))
    .map(({ record, share }) => ({
      state: record.state,
      amount: record.amount,
      thousandths: record.thousandths === null || share === 1 ? record.thousandths : Math.round((record.thousandths * share) / smallestOf(record.currency)) * smallestOf(record.currency),
      currency: record.currency,
    }))

const SETTLED: ReadonlySet<Stand['state']> = new Set(['paid', 'arranged', 'waived'])
export const isSettled = (state: Stand['state']): boolean => SETTLED.has(state)

/** What several that are settled come to together. */
const together = (states: readonly DuesState[]): DuesState => (states.includes('arranged') ? 'arranged' : states.includes('paid') ? 'paid' : 'waived')

export interface Stand {
  /** `so-far`: on a way in parts, with every part paid whose month is over. `settled`: something is, and none of it by paying. */
  state: DuesState | 'so-far' | 'settled'
  /** The parts of the way they pay by, with how each stands. */
  parts: { month: number; state: DuesState; amount: Amount | null }[]
  /** How many of them are settled. */
  done: number
  /** The months that are over with nothing that settles them. For the member and whoever keeps the record alone. */
  left: number[]
  /** The month at whose end something is due next, where nothing is before that. */
  next?: number
  /** They joined after the last part of the year. */
  isNoneLeft: boolean
  /** Something is due by now, by the documents, and not settled. */
  isOpen: boolean
  /** It is not settled, and the documents don't say when it is due. */
  isUntimed: boolean
  /** Whether this year's dues are paid, and whether what is due so far is: undefined where that is for people to say. */
  isPaid?: boolean
  isUpToDate?: boolean
}

/** As much of it as a page needs that says no more than how somebody stands. */
export interface Shown {
  state: Stand['state']
  done: number
  all: number
}
export const shownOf = ({ state, done, parts }: Stand): Shown => ({ state, done, all: parts.length })

export interface Standing {
  /** The ways there are now. */
  ways: readonly Way[]
  /** The way they pay by. */
  way: KeptWay | undefined
  year: number
  /** Today, in UTC. */
  today: string
  joinedAt: Date
  /** The documents give whoever joined a while to pay, and theirs is not over. */
  isNotDueYet?: boolean
}

/** The months at whose end something is due by a way: each part, or all at once in the last there is for it. Undefined where the documents name none, or none since somebody joined. */
const dueIn = (way: Way, year: number, joinedAt: Date): number[] | undefined => {
  if (!way.isWhole) return partsOf(way, year, joinedAt)
  const last = way.months.findLast((month) => month >= joinedIn(year, joinedAt))
  return last === undefined ? undefined : [last]
}

const isOverBy = (year: number, today: string) => (month: number): boolean => `${year}-${String(month).padStart(2, '0')}` < today.slice(0, 7)

/** The first month of a year at whose end anything is due by any of these ways: undefined once it is over, and where one of them has no month. */
export const firstDue = (ways: readonly Way[], year: number, today: string, joinedAt = new Date(0)): number | undefined => {
  const months = ways.map((way) => dueIn(way, year, joinedAt))
  const first = months.includes(undefined) ? Infinity : Math.min(...months.flatMap((some) => some ?? []))
  return Number.isFinite(first) && !isOverBy(year, today)(first) ? first : undefined
}

/** The month before whose end nobody of these has anything due: undefined where somebody has by now, or where that can't be told. */
export const nextDue = (stands: readonly Pick<Stand, 'state' | 'next' | 'isNoneLeft'>[]): number | undefined => {
  const left = stands.filter(({ state, isNoneLeft }) => !isNoneLeft && !isSettled(state))
  return left.length > 0 && left.every(({ next }) => next !== undefined) ? Math.min(...left.map(({ next }) => next!)) : undefined
}

/** How somebody stands with a year's dues. */
export const standOf = (records: readonly Told[], { ways, way, year, today, joinedAt, isNotDueYet = false }: Standing): Stand => {
  const { year: whole, months, at } = countingIn(records)
  const isOver = isOverBy(year, today)
  const stateIn = (month: number): DuesState => at(month)?.state ?? 'none'
  const mine = partsOf(way, year, joinedAt)
  const amounts = way ? amountsOf(way, mine) : []
  const parts = mine.map((month, index) => ({ month, state: stateIn(month), amount: amounts[index] }))
  const isNoneLeft = way !== undefined && !way.isWhole && mine.length === 0
  const settled = parts.filter(({ state }) => SETTLED.has(state))

  // What is due, and when: by their way, or by each they could still pick.
  const due = (way ? [way] : ways).map((one) => dueIn(one, year, joinedAt))
  const isTimed = due.length > 0 && !due.includes(undefined)
  const isNothingDue = isNotDueYet || (isTimed && !due.some((some) => some!.some(isOver)))
  const isDue = !isNotDueYet && due.length > 0 && due.every((some) => some?.some(isOver))
  const said = { parts, done: settled.length, isNoneLeft, isUntimed: false }

  // Every part of a way they were on, paid while they were: that is the year, whatever way they are on by now, and whichever there are.
  const byParts = (): DuesState[] | undefined =>
    records
      .flatMap((record) => (record.way && !record.way.isWhole ? [record.way] : []))
      .map((theirs) => partsOf(theirs, year, joinedAt).map((month) => ({ record: at(month), theirs })))
      .find((some) => some.length > 0 && some.every(({ record, theirs }) => record && SETTLED.has(record.state) && (record.months === null || (record.way && isSameWay(record.way, theirs)))))
      ?.map(({ record }) => record!.state)
  const all = parts.length > 0 && settled.length === parts.length ? parts.map(({ state }) => state) : whole && SETTLED.has(whole.state) && settled.length === parts.length ? [whole.state] : byParts()
  if (all) {
    const state = together(all)
    // Whether something else that was agreed will do is for people to say, once anything is due.
    return { ...said, state, left: [], isOpen: false, ...(state !== 'arranged' ? { isPaid: state === 'paid', isUpToDate: true } : isNothingDue ? { isUpToDate: true } : {}) }
  }

  const counting = [...new Set([whole, ...[...months.keys()].map(at)])].flatMap((record) => (record && record.state !== 'none' ? [record.state] : []))
  const isAny = (...states: DuesState[]) => counting.some((state) => states.includes(state))
  // Of what was let go or agreed on, nobody says that it is paid.
  const begun = isAny('paid', 'part') ? 'part' : counting.length > 0 ? 'settled' : 'none'

  if (parts.length > 0) {
    // Some of the whole year is paid, and nobody said which parts that is.
    const isUnclear = whole?.state === 'part' && parts.some(({ month }) => at(month) === whole)
    const over = parts.filter(({ month }) => isOver(month))
    const left = isNotDueYet || isUnclear ? [] : over.filter(({ state }) => !SETTLED.has(state)).map(({ month }) => month)
    const isBehind = left.length > 0 && begun !== 'none'
    return {
      ...said,
      state: !isUnclear && left.length === 0 && settled.some(({ state }) => state === 'paid') ? 'so-far' : begun,
      left,
      ...(left.length === 0 && !isUnclear ? { next: parts.find(({ month, state }) => !isOver(month) && !SETTLED.has(state))?.month } : {}),
      isOpen: isUnclear ? isDue : left.length > 0,
      ...(isBehind ? { isPaid: false } : {}),
      // Where nothing at all is recorded, it may only not be written down.
      ...(isNothingDue || (left.length === 0 && !isUnclear && !over.some(({ state }) => state === 'arranged')) ? { isUpToDate: true } : isBehind ? { isUpToDate: false } : {}),
    }
  }

  // Whoever has yet to pick a way isn't said to be behind on any, nor anybody on a year that the documents give no month.
  const isBehind = way !== undefined && isDue && begun === 'part' && !isAny('arranged')
  return {
    ...said,
    state: begun,
    left: way && isDue ? due.flatMap((some) => some ?? []).filter(isOver) : [],
    ...(isNothingDue && !isNoneLeft ? { next: firstDue(way ? [way] : ways, year, today, joinedAt) } : {}),
    isOpen: isDue,
    isUntimed: !isNothingDue && due.every((some) => some === undefined),
    ...(isBehind ? { isPaid: false } : {}),
    ...(isNothingDue || isNoneLeft ? { isUpToDate: true } : isBehind ? { isUpToDate: false } : {}),
  }
}
