import { Fragment, type ReactNode } from 'react'
import type { Right } from '@fairgarden/members/lib/policy'
import { LocaleStatus } from '../_locales'

const NAMES: Record<Right, ReactNode> = {
  confirms: <LocaleStatus.RightConfirms />,
  'keeps-dues': <LocaleStatus.RightKeepsDues />,
  administers: <LocaleStatus.RightAdministers />,
  'sees-list': <LocaleStatus.RightSeesList />,
}

/** What a role lets somebody do here, in the page's words. */
export const Rights = ({ rights }: { rights: readonly Right[] }) =>
  rights.map((right, index) => (
    <Fragment key={right}>
      {index > 0 ? ' · ' : null}
      {NAMES[right]}
    </Fragment>
  ))
