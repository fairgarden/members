import type { ComponentProps, ReactNode } from 'react'
import type from '@fairgarden/design/utils/type.module.css'
import styles from './page.module.css'

/** The parts of a page, one under the other, where it has a top of its own. */
export const Sheet = ({ children }: { children?: ReactNode }) => <div className={styles.page}>{children}</div>

/**
 * What every page here is made of: its title, and what is under it, straight
 * on the ground. The bar over it, the sidebar and how wide it runs are the
 * frame's: see `Frame.tsx`.
 */
export function Page({
  eyebrow,
  title,
  beside,
  lede,
  children,
}: {
  eyebrow?: ReactNode
  title: ReactNode
  /** At the end of the title's line. */
  beside?: ReactNode
  lede?: ReactNode
  children?: ReactNode
}) {
  return (
    <Sheet>
      <header className={styles.header}>
        {eyebrow ? <p className={type.typeEyebrow}>{eyebrow}</p> : null}
        {beside ? (
          <div className={styles.titled}>
            <h1 className={type.typeH2}>{title}</h1>
            {beside}
          </div>
        ) : (
          <h1 className={type.typeH2}>{title}</h1>
        )}
        {lede ? <p className={type.typeLead}>{lede}</p> : null}
      </header>
      {children}
    </Sheet>
  )
}

/** A titled part of a page, or of such a part: `within`. With an `id` it is one that a screen reader finds by its title. */
export function Section({ title, id, within = false, children, ...rest }: { title: ReactNode; within?: boolean } & Omit<ComponentProps<'section'>, 'title' | 'className'>) {
  const named = id && `${id}-title`
  const Heading = within ? 'h3' : 'h2'
  return (
    <section {...rest} id={id} aria-labelledby={named} className={within ? styles.tight : styles.section}>
      <Heading id={named} className={within ? type.typeFieldLabel : type.typeSubhead}>
        {title}
      </Heading>
      {children}
    </section>
  )
}

/** Lay children out in a wrapping row, or a column: a `tight` one where they say one thing between them. */
export function Stack({
  row = false,
  tight = false,
  children,
}: {
  row?: boolean
  tight?: boolean
  children?: ReactNode
}) {
  return <div className={row ? styles.row : tight ? styles.tight : styles.stack}>{children}</div>
}

/** Small print under a form. */
export function Note({ children }: { children?: ReactNode }) {
  return <p className={`${type.typeSmall} ${styles.note}`}>{children}</p>
}
