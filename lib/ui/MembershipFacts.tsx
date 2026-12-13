'use client'

import type { ReactNode } from 'react'
import { SpecList, SpecListItem } from '@fairgarden/design/data/spec-list'
import { Badge, type BadgeStatus } from '@fairgarden/design/feedback/badge'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Gender } from '@fairgarden/members/lib/gender'
import { useIndicators, useLocale } from '@fairgarden/members/lib/link'
import type { Member } from '@fairgarden/members/lib/members'

const STATUSES: Record<Member['status'], { badge: BadgeStatus; name: (gender: Gender) => ReactNode }> = {
  probationary: { badge: 'info', name: () => <Locale.MemberStatusProbationary /> },
  active: { badge: 'success', name: (gender) => <Locale.MemberStatusActive gender={gender} /> },
  lapsed: { badge: 'warning', name: () => <Locale.MemberStatusLapsed /> },
  suspended: { badge: 'danger', name: (gender) => <Locale.MemberStatusSuspended gender={gender} /> },
}

/** A membership as the organization records it. */
export function MembershipFacts({ status, joinedAt, roles }: Pick<Member, 'status' | 'joinedAt' | 'roles'>) {
  const gender = useIndicators().prefs.gender ?? 'other'
  const locale = useLocale()
  const { badge, name } = STATUSES[status]
  return (
    <SpecList>
      <SpecListItem label={<Locale.MembershipStatus />}>
        <Badge status={badge}>{name(gender)}</Badge>
      </SpecListItem>
      <SpecListItem label={<Locale.MemberSince />}>
        <time dateTime={joinedAt.toISOString()}>
          <Locale.JoinedOn joined={joinedAt} />
        </time>
      </SpecListItem>
      {roles.length > 0 ? (
        // In the organization's own words, as it has them.
        <SpecListItem label={<Locale.MemberRoles />}>
          {new Intl.ListFormat(locale, { type: 'unit' }).format(roles)}
        </SpecListItem>
      ) : null}
    </SpecList>
  )
}
