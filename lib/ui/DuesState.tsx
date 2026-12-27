import type { ReactNode } from 'react'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Badge, type BadgeStatus } from '@fairgarden/design/feedback/badge'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Shown } from '@fairgarden/members/lib/dues-ways'
import { Link } from '@fairgarden/members/lib/link'

const STATES: Record<Exclude<Shown['state'], 'none'>, { badge: BadgeStatus; name: ReactNode }> = {
  paid: { badge: 'success', name: <Locale.DuesPaid /> },
  'so-far': { badge: 'success', name: <Locale.DuesSoFar /> },
  part: { badge: 'info', name: <Locale.DuesPart /> },
  settled: { badge: 'info', name: <Locale.DuesSettled /> },
  arranged: { badge: 'info', name: <Locale.DuesArranged /> },
  waived: { badge: 'info', name: <Locale.DuesWaived /> },
}

/** How somebody's dues stand. That nothing is recorded is no state of theirs, and has no color. */
export const DuesStateName = ({ state }: { state: Shown['state'] }) => (state === 'none' ? <Locale.DuesNone /> : <Badge status={STATES[state].badge}>{STATES[state].name}</Badge>)

/** The same, with how many parts are settled of how many where somebody pays in parts and has begun to. */
export const DuesStands = ({ state, done, all, countClassName }: Shown & { countClassName?: string }) => (
  <>
    <DuesStateName state={state} />
    {(state === 'so-far' || state === 'part' || state === 'settled') && done > 0 ? (
      <>
        {' '}
        <span className={countClassName}>
          <Locale.PartsOf done={done} all={all} />
        </span>
      </>
    ) : null}
  </>
)

/** On a member's first page: how this year's dues stand, for them alone. */
export const DuesLine = (shown: Shown) => (
  <p>
    <TextLink render={<Link href="/dues" />}>
      <Locale.Dues />
    </TextLink>
    {': '}
    <DuesStands {...shown} />
  </p>
)
