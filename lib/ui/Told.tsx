import type { ReactNode } from 'react'
import type from '@fairgarden/design/utils/type.module.css'
import styles from './told.module.css'

/** What there is to say of somebody, one thing under the other. */
export const Tellings = ({ children }: { children: ReactNode }) => <dl className={styles.tellings}>{children}</dl>

/** One of those, under what it is: either may take more than a line. */
export const Told = ({ label, isSmall = false, children }: { label: ReactNode; /** Under a heading of their own. */ isSmall?: boolean; children: ReactNode }) => (
  <div>
    <dt className={isSmall ? type.typeFieldLabel : type.typeSubhead}>{label}</dt>
    <dd>{children}</dd>
  </div>
)
