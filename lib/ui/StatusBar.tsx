'use client'

import { Link as TextLink } from '@fairgarden/design/actions/link'
import { StatusGlyph } from '@fairgarden/design/feedback/badge'
import { Ground, type FieldPreset } from '@fairgarden/design/foundations/ground'
import type from '@fairgarden/design/utils/type.module.css'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import { Link, useIndicators, useLocale } from '@fairgarden/members/lib/link'
import type { Member } from '@fairgarden/members/lib/members'
import { STATUSES } from './MembershipFacts'
import styles from './status-bar.module.css'

const FIELDS = { active: 'leaf', probationary: 'royal', lapsed: 'amber', suspended: 'brick' } as const satisfies Record<Member['status'], FieldPreset>

/** Over a member's first page: who they are, how their membership stands and since when, on its color, and the way to read more of it. */
export function StatusBar({ name, status, joinedAt }: Pick<Member, 'status' | 'joinedAt'> & { name: string | null }) {
  const [locale, gender] = [useLocale(), useIndicators().prefs.gender ?? 'other']
  const { badge, name: word } = STATUSES[status]
  return (
    <Ground kind="field" preset={FIELDS[status]} render={<header />} className={styles.bar}>
      <h1 className={`${type.typeItemhead} ${styles.name}`}>{name === null ? <Locale.Home /> : <bdi>{name}</bdi>}</h1>
      <p className={`${type.typeBodyUi} ${styles.facts}`}>
        <strong className={styles.status}>
          {/* Its word is beside it. */}
          <StatusGlyph status={badge} className={styles.shape} />
          {word(gender)}
        </strong>
        <span>
          <Locale.Since day={dayIn(locale, joinedAt)} />
        </span>
      </p>
      <TextLink className={`${type.typeBodyUi} ${styles.way}`} render={<Link href="/status" />}>
        <Locale.SeeYourStatus />
      </TextLink>
    </Ground>
  )
}
