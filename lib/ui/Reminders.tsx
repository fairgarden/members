import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn, LOG_ID } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import type { SaidReminder } from '@fairgarden/members/lib/reminder-says'
import type { ReminderAbout } from '@fairgarden/members/lib/reminder-written'
import { Note, Stack } from './Page'
import styles from './reminders.module.css'

/** The one thing there is to do about each, wherever it is said. */
export const WAYS: Record<ReminderAbout, { href: string; words: ReactNode }> = {
  hours: { href: `/hours#${LOG_ID}`, words: <Locale.GoLogHours /> },
  dues: { href: '/dues', words: <Locale.Dues /> },
}

/** On the page of somebody's reminders: what whoever keeps the hours or the dues reminds them of. It goes as they put it away, or as the thing is done. */
export function Reminders({ reminders, locale, away }: { reminders: readonly SaidReminder[]; locale: string; /** The form that puts one away; what stands in for the page has the button alone. */ away: (id: string, button: ReactNode) => ReactNode }) {
  return reminders.map(({ id, about, says, line, by, sentAt }) => (
    <aside key={id} className={styles.reminder}>
      <p>{says}</p>
      {line ? <p dir="auto">{line}</p> : null}
      <Note>
        {by === null ? null : (
          <>
            <bdi>{by}</bdi>
            {' · '}
          </>
        )}
        {dayIn(locale, sentAt.toISOString().slice(0, 10))}
      </Note>
      <Stack row>
        <Button render={<Link href={WAYS[about].href} />} nativeButton={false}>
          {WAYS[about].words}
        </Button>
        {away(
          id,
          <Button type="submit" variant="text">
            <Locale.PutAway />
          </Button>
        )}
      </Stack>
    </aside>
  ))
}
