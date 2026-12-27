import type { ReactNode } from 'react'
import styles from './home-sheet.module.css'

/**
 * A member's first page: the bar over it, what has gone wrong or been done,
 * the events, and what there is to look at. In that order wherever it is read:
 * where there is room for three columns the events are in the last one, and
 * the rest beside them, by the styles alone.
 */
export const HomeSheet = ({ bar, said, events, children }: { bar: ReactNode; said?: ReactNode; /** None for somebody whose membership is on hold. */ events?: ReactNode; children: ReactNode }) => (
  <div className={events ? `${styles.home} ${styles.beside}` : styles.home}>
    <div className={styles.over}>
      {bar}
      {said}
    </div>
    {events ? <div className={styles.events}>{events}</div> : null}
    <div className={styles.rest}>{children}</div>
  </div>
)
