import type { ReactNode } from 'react'
import { Locale } from '@fairgarden/members/app/_locales'
import type { Reminder, ReminderAbout, ReminderWords } from './reminder-written.ts'

const either = <Said,>(says: Said) => ({ none: says, some: says })

/**
 * What a reminder says: of what is written down, and never that somebody owes
 * it, which only they may know. Whoever sends one picks it by its words, and it
 * is read in the language of whoever has it, on their first page and in an
 * email: by whether `none` of it is written down for them, or `some`.
 *
 * For the server alone: a page is given what each of them says, and no browser
 * the words of every email in every language.
 */
export const REMINDS = {
  hours: { gentle: either(Locale.RemindHoursGentle), talk: either(Locale.RemindHoursTalk), thanks: either(Locale.RemindHoursThanks) },
  dues: { gentle: { none: Locale.RemindDuesGentle, some: Locale.RemindDuesGentleSome }, talk: either(Locale.RemindDuesTalk), thanks: { none: Locale.RemindDuesThanks, some: Locale.RemindDuesThanksSome } },
} as const satisfies Record<ReminderAbout, Record<ReminderWords, unknown>>

/** A reminder with what it says, as a page shows it. */
export interface SaidReminder extends Reminder {
  says: ReactNode
}

export const reminderSays = ({ about, words, isBegun }: Pick<Reminder, 'about' | 'words' | 'isBegun'>): ReactNode => {
  const Says = REMINDS[about][words][isBegun ? 'some' : 'none']
  return <Says />
}
