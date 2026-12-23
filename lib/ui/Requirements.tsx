import { Badge } from '@fairgarden/design/feedback/badge'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { Requirement } from '@fairgarden/members/lib/policy'
import styles from './requirements.module.css'

/** Whether one of them is done, beside what it is. */
export function RequirementState({ met }: Pick<Requirement, 'met'>) {
  return met ? (
    <Badge status="success">
      <Locale.RequirementDone />
    </Badge>
  ) : (
    <Badge status="info">
      <Locale.RequirementLeft />
    </Badge>
  )
}

/** What the organization asks of somebody before they join, in its words, and how far along they are. */
export function Requirements({ requirements }: { requirements: readonly Requirement[] }) {
  return (
    <ul className={styles.list}>
      {requirements.map(({ id, words, met }) => (
        <li key={id} className={styles.one}>
          <span dir="auto">{words}</span>
          <RequirementState met={met} />
        </li>
      ))}
    </ul>
  )
}
