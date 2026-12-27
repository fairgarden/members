'use client'

import type { ReactNode } from 'react'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Badge, type BadgeStatus } from '@fairgarden/design/feedback/badge'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Gender } from '@fairgarden/members/lib/gender'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { useIndicators, useLocale } from '@fairgarden/members/lib/link'
import type { Member } from '@fairgarden/members/lib/members'

/** What each status is called, and which of the design system's its shape and color are. */
export const STATUSES: Record<Member['status'], { badge: BadgeStatus; name: (gender: Gender) => ReactNode }> = {
  probationary: { badge: 'info', name: () => <Locale.MemberStatusProbationary /> },
  active: { badge: 'success', name: (gender) => <Locale.MemberStatusActive gender={gender} /> },
  lapsed: { badge: 'warning', name: () => <Locale.MemberStatusLapsed /> },
  suspended: { badge: 'danger', name: (gender) => <Locale.MemberStatusSuspended gender={gender} /> },
}

/** How a membership stands. Of anybody but whoever is reading, the gender is not known: `other`. */
export function StatusBadge({ status, gender }: Pick<Member, 'status'> & { gender: Gender }) {
  const { badge, name } = STATUSES[status]
  return <Badge status={badge}>{name(gender)}</Badge>
}

/** A membership as the organization records it. */
export function MembershipFacts({
  status,
  joinedAt,
  roles,
  isTheirs = false,
}: Pick<Member, 'status' | 'roles'> & {
  /** Null where it is said elsewhere on the page. */
  joinedAt: Date | null
  /** Of somebody other than whoever is reading, whose gender is not known here. */
  isTheirs?: boolean
}) {
  const own = useIndicators().prefs.gender ?? 'other'
  const gender = isTheirs ? 'other' : own
  const locale = useLocale()
  return (
    <SpecList>
      <SpecListItem label={<Locale.MembershipStatus />}>
        <StatusBadge status={status} gender={gender} />
      </SpecListItem>
      {joinedAt ? (
        <SpecListItem label={<Locale.MemberSince />}>
          <time dateTime={joinedAt.toISOString()}>{dayIn(locale, joinedAt)}</time>
        </SpecListItem>
      ) : null}
      {roles.length > 0 ? (
        // In the organization's own words, as it has them.
        <SpecListItem label={<Locale.MemberRoles />}>
          {new Intl.ListFormat(locale, { type: 'unit' }).format(roles)}
        </SpecListItem>
      ) : null}
    </SpecList>
  )
}
