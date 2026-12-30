'use client'

import { useId, type ReactElement, type ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { ActivityFeed, ActivityItem } from '@fairgarden/design/content/activity'
import { Avatar, AvatarFallback } from '@fairgarden/design/feedback/avatar'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Icon } from '@fairgarden/design/foundations/icon'
import { Tabs, TabsList, TabsPanel, TabsTab } from '@fairgarden/design/navigation/tabs'
import type from '@fairgarden/design/utils/type.module.css'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { asks } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/tag/_ui/Meetings'
import type { From } from '@fairgarden/members/lib/home'
import { dayIn, isolated } from '@fairgarden/members/lib/hours-written'
import { Link, useLocale } from '@fairgarden/members/lib/link'
import type { Waiting } from '@fairgarden/members/lib/waits'
import { LogoPicture } from './LogoPicture'
import { asksAt } from './places'
import { REMINDERS, WAYS } from './Reminders'
import { AskForCommittees } from './WaitsForYou'
import styles from './events.module.css'

/** Where an event leads. */
interface Way {
  href: string
  words: ReactNode
  /** To another service, which is no page of this one. */
  isElsewhere?: boolean
}

/** One event: what there is to say, and under it in one line where it leads and when it was. All of it leads there. */
export function EventRow({ way, under, children, ...item }: { avatar?: ReactNode; /** Who, by name. */ actor?: ReactNode; way?: Way; under?: ReactNode; children: ReactNode }) {
  const time = (
    <>
      {way ? <TextLink {...(way.isElsewhere ? { href: way.href } : { render: <Link href={way.href} /> })}>{way.words}</TextLink> : null}
      {way && under ? ' · ' : null}
      {under}
    </>
  )
  return (
    <ActivityItem {...item} className={styles.row} time={time}>
      {children}
    </ActivityItem>
  )
}

const Bell = () => (
  <Avatar size="sm" aria-hidden="true">
    <AvatarFallback>
      <Icon name="notifications" size="tag" />
    </AvatarFallback>
  </Avatar>
)

/** Another service, by its mark, or else by the first letter of its name: in place of a member's picture. */
export const ServiceMark = ({ name, logo }: Pick<From, 'name' | 'logo'>) =>
  logo ? (
    <span className={styles.mark}>
      <LogoPicture logo={logo} />
    </span>
  ) : (
    <Avatar size="sm" aria-hidden="true">
      <AvatarFallback>{[...name][0]}</AvatarFallback>
    </Avatar>
  )

/** What somebody wrote themselves, in place of the words they picked, and what it is about: there is room for one of the two, and theirs is the one that says more. */
const WRITTEN = { hours: (line: string) => <Locale.RemindHoursLine line={isolated(line)} />, dues: (line: string) => <Locale.RemindDuesLine line={isolated(line)} /> }

/** What waits for a member, or for what the organization leaves them to do: a line for each, with its one way on. Each is there until it is done. */
export const useReminders = (waits: Waiting | undefined): ReactElement[] => {
  const locale = useLocale()
  if (!waits) return []
  const { reminders, claimed, isAsked, isFriendAsking, isAvailabilityOld, committees, applicants, duesAsks, notHere, toGive } = waits
  const line = (key: string, says: ReactNode, href: string, words: ReactNode, under?: ReactNode) => (
    <EventRow key={key} avatar={<Bell />} way={{ href, words }} under={under}>
      {says}
    </EventRow>
  )
  return [
    ...reminders.map(({ id, about, words, isBegun, line: written, by, sentAt }) =>
      line(
        id,
        // With a line of theirs, all of both is on the page of reminders, and what there is to do about it.
        written ? WRITTEN[about](written) : REMINDERS[about][words][isBegun ? 'some' : 'none'],
        written ? '/events/reminders' : WAYS[about].href,
        written ? <Locale.ReadIt /> : WAYS[about].words,
        <>
          {by === null ? null : (
            <>
              <bdi>{by}</bdi>
              {' · '}
            </>
          )}
          {dayIn(locale, sentAt.toISOString().slice(0, 10))}
        </>
      )
    ),
    ...claimed.map(({ id, name }) => line(`met-${id}`, asks(name), '/events/reminders', <Locale.AnswerThem />)),
    ...(isAsked ? [line('asked', <Locale.WorkedTogetherAsked />, '/hours', <Locale.AnswerThem />)] : []),
    ...(isFriendAsking ? [line('friend', <Locale.FriendAsks />, '/friends', <Locale.AnswerThem />)] : []),
    ...(isAvailabilityOld ? [line('availability', <Locale.WhenFreeOld />, '/availability', <Locale.LookItOver />)] : []),
    ...(committees.waiting > 0 ? [line('committees', <AskForCommittees {...committees} />, asksAt(committees), <Locale.AnswerThem />)] : []),
    ...(applicants > 0 ? [line('applicants', <Locale.PeopleWaiting waiting={applicants} />, '/applicants', <Locale.SeeApplicants />)] : []),
    ...(duesAsks > 0 ? [line('dues', <Locale.DuesAsks asking={duesAsks} />, '/dues/everyone', <Locale.SeeDuesAsks />)] : []),
    ...(notHere > 0 ? [line('not-here', <Locale.PeopleNotHere waiting={notHere} />, '/roll', <Locale.SeeWho />)] : []),
    ...(toGive > 0 ? [line('to-give', <Locale.PeopleWithoutPosition people={toGive} />, '/roll#to-give', <Locale.SeeWho />)] : []),
  ]
}

/** Events on the page they have to themselves, each whole; or a few words where there are none. */
export const AllEvents = ({ rows, nothing }: { rows: readonly ReactNode[]; nothing: ReactNode }) => (rows.length > 0 ? <ActivityFeed className={styles.whole}>{rows}</ActivityFeed> : <p>{nothing}</p>)

/** The same of what waits for whoever is looking. */
export const AllReminders = ({ waits }: { waits: Waiting | undefined }) => <AllEvents rows={useReminders(waits)} nothing={waits ? <Locale.NothingWaits /> : <Locale.CannotShow />} />

/** Events as they will be, before any are known. */
export const eventsWaiting = (many: number): ReactElement[] =>
  Array.from({ length: many }, (_, at) => (
    <EventRow
      key={at}
      avatar={
        <Skeleton shape="round">
          <Avatar size="sm" />
        </Skeleton>
      }
      under={<Skeleton width="16ch" />}
    >
      <Skeleton width={['92%', '64%', '80%'][at % 3]} />
    </EventRow>
  ))

const PAGES = [
  { of: 'all', href: '/events', name: <Locale.EventsAll /> },
  { of: 'reminders', href: '/events/reminders', name: <Locale.Reminders /> },
  { of: 'activity', href: '/events/activity', name: <Locale.Activity /> },
] as const

/** The pages of all the events there are. */
export const EventsPages = ({ at, className = '' }: { at?: (typeof PAGES)[number]['of']; className?: string }) => (
  <nav aria-label={useText(Locale.Events)} className={`${styles.pages} ${className}`}>
    <ul>
      {PAGES.map(({ of, href, name }) => (
        <li key={of}>
          <TextLink kind="nav" aria-current={of === at ? 'page' : undefined} render={<Link href={href} />}>
            {name}
          </TextLink>
        </li>
      ))}
    </ul>
  </nav>
)

/** The most there are on a first page, where it is wide. */
const MOST = 10
/** And where it is over the rest of the page: `events.module.css` has as many. */
const LINES = 4
/** And as many where that is short: with more of them, the way to all of them says how many. */
const FEWEST = 2

/**
 * On a member's first page: what waits for them, and what they and the others
 * did, in one list with a tab for each. It takes as much room whichever is
 * picked: see the styles. Without JavaScript there
 * is nothing to pick with, and the pages of each are linked instead. What
 * could not be looked up is undefined, and the list says so.
 */
export function Events({ waits, activity }: { waits: Waiting | undefined; /** A row for each. */ activity: readonly ReactNode[] | undefined }) {
  const reminders = useReminders(waits)
  const id = useId()
  const missed = [<EventRow key="missed"><Locale.CannotShow /></EventRow>]
  const lists = {
    all: { rows: [...(waits && activity ? [] : missed), ...reminders, ...(activity ?? [])], nothing: <Locale.NoActivityYet /> },
    reminders: { rows: waits ? reminders : missed, nothing: <Locale.NothingWaits /> },
    activity: { rows: activity ?? missed, nothing: <Locale.NoActivityYet /> },
  }
  // On a phone: as many lines as there are, up to four, under each tab.
  const lines = Math.min(LINES, Math.max(1, lists.all.rows.length))
  return (
    <section className={styles.events} aria-labelledby={id}>
      <h2 id={id} className={`${type.typeSubhead} ${styles.title}`}>
        <Locale.Events />
      </h2>
      <EventsPages className={styles.unpicked} />
      <Tabs defaultValue="all" className={styles.tabs}>
        <TabsList overflowLabel={<Locale.ShowMore />}>
          {PAGES.map(({ of, name }) => (
            <TabsTab key={of} value={of}>
              {name}
            </TabsTab>
          ))}
        </TabsList>
        {PAGES.map(({ of, href }) => {
          const { rows, nothing } = lists[of]
          return (
            <TabsPanel key={of} value={of} className={of === 'all' ? styles.panel : `${styles.panel} ${styles.other}`}>
              <div className={styles.room}>
                <ActivityFeed className={styles.few} data-lines={lines}>{rows.length > 0 ? rows.slice(0, MOST) : <EventRow>{nothing}</EventRow>}</ActivityFeed>
                <p className={styles.more}>
                  {rows.length > 0 ? (
                    <TextLink render={<Link href={href} />}>
                      {of === 'reminders' && rows.length > FEWEST ? <Locale.ShowAllReminders count={rows.length} /> : <Locale.ShowMore />}
                    </TextLink>
                  ) : null}
                </p>
              </div>
            </TabsPanel>
          )
        })}
      </Tabs>
    </section>
  )
}
