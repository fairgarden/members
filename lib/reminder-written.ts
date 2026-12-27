/** What a reminder can be about, and the few ways it can be put. Free of imports: the browser reads it too. */

export const ABOUTS = ['hours', 'dues'] as const
export type ReminderAbout = (typeof ABOUTS)[number]
export const isAbout = (value: string): value is ReminderAbout => (ABOUTS as readonly string[]).includes(value)

/** That something is left, that it can be talked about, or thanks before either. */
export const REMINDER_WORDS = ['gentle', 'talk', 'thanks'] as const
export type ReminderWords = (typeof REMINDER_WORDS)[number]

export const LONGEST_LINE = 200

/** A reminder as the first page of whoever it is for has it. */
export interface Reminder {
  id: string
  about: ReminderAbout
  words: ReminderWords
  /** Something of it is written down already, and not all. */
  isBegun: boolean
  line: string | null
  /** Null for somebody who gave no name, or is no member any more. */
  by: string | null
  sentAt: Date
}
