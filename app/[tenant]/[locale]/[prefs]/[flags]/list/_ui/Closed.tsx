import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { ListAnswer } from '@fairgarden/members/lib/policy'
import { Page } from '@fairgarden/members/lib/ui/Page'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { LocaleList } from '../_locales'
import styles from './person.module.css'

/**
 * In place of the list, for a member the organization's documents do not let
 * see it, with why, in their words. The same in place of anybody's page in it:
 * whether there is somebody there is not said either.
 */
export function Closed({ reasons }: Pick<ListAnswer, 'reasons'>) {
  return (
    <Page title={<Locale.MemberList />}>
      <Alert status={reasons ? 'info' : 'warning'} statusLabel={reasons ? <Locale.StatusInformation /> : <Locale.StatusWarning />} title={reasons ? <LocaleList.Closed /> : <LocaleList.Unchecked />}>
        {reasons && reasons.length > 0 ? (
          <>
            <LocaleList.ClosedFor />
            <ul className={styles.reasons}>
              {reasons.map((reason) => (
                <li key={reason} dir="auto">
                  {reason}
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </Alert>
      <PolicyNote>
        <LocaleList.ClosedNote />
      </PolicyNote>
    </Page>
  )
}
