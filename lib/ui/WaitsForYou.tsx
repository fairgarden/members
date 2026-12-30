import type { ReactNode } from 'react'
import { Button } from '@fairgarden/design/actions/button'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { CommitteeAsks } from '@fairgarden/members/lib/committee-list'
import { isolated } from '@fairgarden/members/lib/hours-written'
import { Link } from '@fairgarden/members/lib/link'
import { asksAt } from './places'
import styles from './waits.module.css'

/** What there is to answer or look at, beside what comes with buttons of its own. */
export interface Waits {
  /** Somebody says that they worked together. */
  isAsked: boolean
  /** Somebody asks to be friends. */
  isFriendAsking: boolean
  /** What they said of when they are free was last looked over long ago. */
  isAvailabilityOld: boolean
  /** Who asks to be on a committee, for whoever heads it. */
  committees: CommitteeAsks
  /** How many ask to join, for whoever may let them in. */
  applicants: number
  /** How many wrote about their dues, for whoever keeps the record. */
  duesAsks: number
  /** How many were invited and have not signed in yet, for whoever may let people in. */
  notHere: number
  /** How many of them are here, and have a position by the list that nobody has given them yet, for the same people. */
  toGive: number
}

/** Who asks to be on which committee, or how many do. */
export const AskForCommittees = ({ waiting, only }: CommitteeAsks) => (only ? <Locale.CommitteeAsksName name={isolated(only.name)} committee={isolated(only.committee)} /> : <Locale.CommitteeAsks asking={waiting} />)

const Line = ({ says, href, way }: { says: ReactNode; href: string; way: ReactNode }) => (
  <li className={styles.line}>
    <p>{says}</p>
    <Button size="sm" render={<Link href={href} />} nativeButton={false}>
      {way}
    </Button>
  </li>
)

/** Each in a line of its own, with the one way on from it. */
const Lines = ({ isAsked, isFriendAsking, isAvailabilityOld, committees, applicants, duesAsks, notHere, toGive }: Waits) =>
  isAsked || isFriendAsking || isAvailabilityOld || committees.waiting > 0 || applicants > 0 || duesAsks > 0 || notHere > 0 || toGive > 0 ? (
    <ul className={styles.lines}>
      {isAsked ? <Line says={<Locale.WorkedTogetherAsked />} href="/hours" way={<Locale.AnswerThem />} /> : null}
      {isFriendAsking ? <Line says={<Locale.FriendAsks />} href="/friends" way={<Locale.AnswerThem />} /> : null}
      {isAvailabilityOld ? <Line says={<Locale.WhenFreeOld />} href="/availability" way={<Locale.LookItOver />} /> : null}
      {committees.waiting > 0 ? <Line says={<AskForCommittees {...committees} />} href={asksAt(committees)} way={<Locale.AnswerThem />} /> : null}
      {applicants > 0 ? <Line says={<Locale.PeopleWaiting waiting={applicants} />} href="/applicants" way={<Locale.SeeApplicants />} /> : null}
      {duesAsks > 0 ? <Line says={<Locale.DuesAsks asking={duesAsks} />} href="/dues/everyone" way={<Locale.SeeDuesAsks />} /> : null}
      {notHere > 0 ? <Line says={<Locale.PeopleNotHere waiting={notHere} />} href="/roll" way={<Locale.SeeWho />} /> : null}
      {toGive > 0 ? <Line says={<Locale.PeopleWithoutPosition people={toGive} />} href="/roll#to-give" way={<Locale.SeeWho />} /> : null}
    </ul>
  ) : null

/**
 * On the page of somebody's reminders: everything that waits for them, each
 * with its way on. It is on the page where there is nothing, with a few words
 * that say so, for what is asked there has to stay where it is to say what
 * became of an answer: see `useInPlace`.
 */
export const WaitsForYou = ({ reminders, meetings, ...waits }: Waits & { reminders: ReactNode; meetings: ReactNode }) => (
  <div className={styles.waits}>
    <p className={styles.nothing}>
      <Locale.NothingWaits />
    </p>
    {reminders}
    {meetings}
    <Lines {...waits} />
  </div>
)
