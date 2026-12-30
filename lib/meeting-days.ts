import { DAYS, type Day } from './availability-written.ts'

/**
 * The day that a body meets by itself, as the organization's documents have
 * it: the first Monday of every month, at half past six. The times are as on a
 * clock on the wall where the organization is.
 *
 * One that is every other month begins with January, one that is quarterly is
 * in January, April, July and October, and one that is yearly in January.
 *
 * What is not known here is taken as if the documents did not say it: a day
 * that is half told is no day to come on.
 */

const MONTHLY = ['monthly', 'every-two-months', 'quarterly', 'yearly'] as const
const WEEKS = ['first', 'second', 'third', 'fourth', 'last'] as const
const TWICE = ['first-and-third', 'second-and-fourth'] as const

export type MeetingDay = (
  | { often: 'weekly'; week: null }
  | { often: 'twice-a-month'; week: (typeof TWICE)[number] }
  | { often: (typeof MONTHLY)[number]; week: (typeof WEEKS)[number] }
) & {
  day: Day
  /** `18:30`, or null where they don't say. */
  starts: string | null
  /** Only with when it starts, and after it. */
  ends: string | null
}

const oneOf = <One extends string>(all: readonly One[], value: unknown): One | undefined => all.find((one) => one === value)
const clockOf = (value: unknown): string | null => (typeof value === 'string' && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : null)

const whichOf = ({ often, week }: Record<string, unknown>): Pick<MeetingDay, 'often' | 'week'> | undefined => {
  if (often === 'weekly') return { often, week: null }
  const twice = oneOf(TWICE, week)
  if (often === 'twice-a-month') return twice && { often, week: twice }
  const [monthly, once] = [oneOf(MONTHLY, often), oneOf(WEEKS, week)]
  return monthly && once && { often: monthly, week: once }
}

/** The `meets` of a body, or null where it says no day that is known here. */
export const meetingDayIn = (meets: unknown): MeetingDay | null => {
  if (typeof meets !== 'object' || meets === null) return null
  const said = meets as Record<string, unknown>
  const [which, day, starts, ends] = [whichOf(said), oneOf(DAYS, said.day), clockOf(said.starts), clockOf(said.ends)]
  return which && day ? ({ ...which, day, starts, ends: starts && ends && ends > starts ? ends : null } as MeetingDay) : null
}
