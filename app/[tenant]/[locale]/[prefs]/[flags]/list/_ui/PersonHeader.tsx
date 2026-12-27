'use client'

import type { ReactNode } from 'react'
import { Skeleton } from '@fairgarden/design/feedback/skeleton'
import { Breadcrumb } from '@fairgarden/design/navigation/breadcrumb'
import { RecordHeader, RecordHeaderFact } from '@fairgarden/design/page/record-header'
import { useText } from '@fairgarden/localization/locale'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { Link, useLocale } from '@fairgarden/members/lib/link'
import type { Listed } from '@fairgarden/members/lib/listing'
import { Portrait } from '@fairgarden/members/lib/ui/Portrait'

/** The top of somebody's page: what they go by, what they show of their membership, and the way back to the list. With nobody, the page is on its way. */
export function PersonHeader({
  person,
  isInList,
  beside,
}: {
  person?: Pick<Listed, 'name' | 'joinedAt' | 'roles'>
  /** They came by the list. Not somebody who may not see it, on their own page: they came from their profile. */
  isInList: boolean
  /** Beside their name. */
  beside?: ReactNode
}) {
  const locale = useLocale()
  const path = useText(Locale.Breadcrumb)
  const name = !person ? <Skeleton width="12ch" /> : person.name === null ? <Locale.NoName /> : <bdi>{person.name}</bdi>
  const portrait = <Portrait name={person?.name ?? null} size="lg" />
  return (
    <RecordHeader
      breadcrumb={<Breadcrumb items={[isInList ? { label: <Locale.MemberList />, href: '/list' } : { label: <Locale.YourProfile />, href: '/profile' }]} current={name} aria-label={path} overflowLabel={path} renderLink={(href) => <Link href={href} />} />}
      avatar={person ? portrait : <Skeleton shape="round">{portrait}</Skeleton>}
      title={name}
      status={beside}
      facts={
        person && (person.joinedAt || person.roles.length > 0) ? (
          <>
            {person.joinedAt ? (
              <RecordHeaderFact label={<Locale.MemberSince />}>
                {dayIn(locale, person.joinedAt)}
              </RecordHeaderFact>
            ) : null}
            {person.roles.length > 0 ? (
              // In the organization's own words, as it has them.
              <RecordHeaderFact label={<Locale.MemberRoles />}>
                <bdi>{new Intl.ListFormat(locale, { type: 'unit' }).format(person.roles)}</bdi>
              </RecordHeaderFact>
            ) : null}
          </>
        ) : undefined
      }
    />
  )
}
