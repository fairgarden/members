import type { ReactNode } from 'react'
import { Collapsible, CollapsiblePanel, CollapsibleTrigger } from '@fairgarden/design/disclosure/collapsible'
import type from '@fairgarden/design/utils/type.module.css'
import styles from './folded.module.css'

/** What is looked at now and then, folded away under its name. Without JavaScript and on paper it is open, under the same name. */
export const Folded = ({ name, isOpen = false, children }: { name: ReactNode; /** Open to begin with. */ isOpen?: boolean; children: ReactNode }) => (
  <Collapsible defaultOpen={isOpen}>
    <CollapsibleTrigger>{name}</CollapsibleTrigger>
    <CollapsiblePanel>
      <p className={`${type.typeFieldLabel} ${styles.name}`}>{name}</p>
      {children}
    </CollapsiblePanel>
  </Collapsible>
)
