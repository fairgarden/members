import { Fragment, type ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Badge } from '@fairgarden/design/feedback/badge'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Entry, Somebody } from '@fairgarden/members/lib/hours'
import { byMonth, clockIn, dayIn, lengthIn, monthIn } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import { Note, Section, Stack } from '@fairgarden/members/lib/ui/Page'
import { LocaleHours } from '../_locales'
import styles from './hours.module.css'

/** Who else had to do with an entry: whoever logged it for somebody, or worked with them and asked; and that it is not all theirs any more. */
export const Others = ({ loggedBy, askedBy, changedAt }: Pick<Entry, 'loggedBy' | 'askedBy' | 'changedAt'>) =>
  loggedBy || askedBy ? (
    <>
      {loggedBy ? (
        loggedBy.name === null ? (
          <LocaleHours.LoggedBySomebody />
        ) : (
          <LocaleHours.LoggedBy name={loggedBy.name} />
        )
      ) : askedBy?.name ? (
        <LocaleHours.With name={askedBy.name} />
      ) : (
        <LocaleHours.WithSomebody />
      )}
      {changedAt ? (
        <>
          {' · '}
          <LocaleHours.ChangedSince />
        </>
      ) : null}
    </>
  ) : null

const Struck = ({ by, at, because, locale }: { by: Somebody | null; at: Date; because: string | null; locale: string }) => (
  <>
    {by?.name ? <LocaleHours.StruckBy name={by.name} day={dayIn(locale, at)} /> : <LocaleHours.StruckBySomebody day={dayIn(locale, at)} />} <bdi>{because}</bdi>
  </>
)

/** Each time that an entry was struck, by whom, when and why, and put back, by whom and when: the last of them last. */
export const Strikes = ({ struckAt, struckBy, struckBecause, undone, locale }: Pick<Entry, 'struckAt' | 'struckBy' | 'struckBecause' | 'undone'> & { locale: string }) => (
  <>
    {undone.map((one, index) => (
      <Fragment key={index}>
        <Struck by={one.struckBy} at={one.struckAt} because={one.because} locale={locale} />{' '}
        {/* On a line of its own: their reason may have no full stop. */}
        <span className={styles.line}>{one.by.name ? <LocaleHours.PutBackBy name={one.by.name} day={dayIn(locale, one.at)} /> : <LocaleHours.PutBackBySomebody day={dayIn(locale, one.at)} />}</span>{' '}
      </Fragment>
    ))}
    {struckAt ? <Struck by={struckBy} at={struckAt} because={struckBecause} locale={locale} /> : null}
  </>
)

function Row({ entry, locale }: { entry: Entry; locale: string }) {
  const { id, day, startedAt, minutes, kind, what, loggedBy, askedBy, struckAt, undone } = entry
  return (
    <li>
      <p className={styles.titled}>
        {/* A page of its own, to change it or to say what is wrong with it: not asked for ahead of time, there can be hundreds. */}
        <TextLink render={<Link href={`/hours/entry/${id}`} prefetch={false} />}>
          <bdi className={struckAt ? styles.struck : undefined}>{what}</bdi>
        </TextLink>
        {struckAt ? (
          <Badge status="warning">
            <LocaleHours.DoesNotCount />
          </Badge>
        ) : null}
      </p>
      <Note>
        {lengthIn(locale, minutes)}
        {' · '}
        {dayIn(locale, day)}
        {startedAt ? ` · ${clockIn(locale, startedAt)}` : null}
        {' · '}
        {kind === 'open' ? <Locale.KeepingOpen /> : <Locale.OtherWork />}
        {loggedBy || askedBy ? (
          <>
            {' · '}
            <Others {...entry} />
          </>
        ) : null}
      </Note>
      {struckAt || undone.length > 0 ? (
        <Note>
          <Strikes {...entry} locale={locale} />
        </Note>
      ) : null}
    </li>
  )
}

/** What somebody logged in a year, newest first, by month, each with what counts of it. */
export function Entries({ entries, title, nothing, locale }: { entries: readonly Entry[]; title: ReactNode; /** In place of them, where there are none. */ nothing: ReactNode; locale: string }) {
  return (
    <Section title={title}>
      {entries.length === 0 ? <p>{nothing}</p> : null}
      {byMonth(entries).map(({ month, entries: those, minutes }) => (
        <Stack key={month} tight>
          <h3 className={`${type.typeFieldLabel} ${styles.month}`}>
            <span>{monthIn(locale, month)}</span>
            <span className={type.typeData}>{lengthIn(locale, minutes)}</span>
          </h3>
          <ul id={`logged-${month}`} className={styles.listed}>
            {those.map((entry) => (
              <Row key={entry.id} entry={entry} locale={locale} />
            ))}
          </ul>
        </Stack>
      ))}
    </Section>
  )
}
