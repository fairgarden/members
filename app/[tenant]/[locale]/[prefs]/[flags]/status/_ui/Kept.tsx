import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn, lengthIn } from '@fairgarden/members/lib/hours-written'
import type { goodStandingOf, MembershipChange } from '@fairgarden/members/lib/membership'
import { DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { StatusBadge } from '@fairgarden/members/lib/ui/MembershipFacts'
import { Note, Section } from '@fairgarden/members/lib/ui/Page'
import { RequirementState } from '@fairgarden/members/lib/ui/Requirements'
import styles from './status.module.css'

type Asks = Awaited<ReturnType<typeof goodStandingOf>>
const isKnown = ({ state }: Pick<NonNullable<Asks>[number], 'state'>) => state === 'met' || state === 'left' || state === 'over'

/** What the documents ask of a member in good standing, in their words, and how somebody stands: as far as that is known here. It changes nothing. How many hours that is by is for their own page: on theirs in the list there is nothing of hours but whether they will do. */
export function GoodStanding({ asks, locale, isTheirs = false }: { asks: Asks; locale: string; /** Whoever is looking is on the page of their own status. */ isTheirs?: boolean }) {
  if (asks?.length === 0) return null
  const rest = (asks ?? []).filter((one) => !isKnown(one) && one.dues === undefined)
  return (
    <Section title={<Locale.GoodStanding />}>
      {asks === undefined ? (
        <Alert status="warning" statusLabel={<Locale.StatusWarning />} title={<Locale.Unchecked />} />
      ) : (
        <>
          <Note>
            <Locale.GoodStandingNote />
          </Note>
          <ul className={styles.asks}>
            {asks.filter((one) => !rest.includes(one)).map(({ id, words, state, hours, dues }) => (
              <li key={id}>
                <span dir="auto" className={styles.words}>
                  {words ?? <Locale.NoReason />}
                </span>
                <span>
                  {isTheirs && hours?.needed !== undefined ? (
                    <>
                      <Locale.SoFar done={lengthIn(locale, hours.minutes)} needed={lengthIn(locale, hours.needed)} />{' '}
                    </>
                  ) : null}
                  {/* What the record of dues doesn't settle is for people to say: here it says what there is. */}
                  {dues !== undefined && !isKnown({ state }) ? <DuesStateName state={dues} /> : <RequirementState met={state === 'met'} />}
                </span>
              </li>
            ))}
          </ul>
          {rest.length > 0 ? (
            <>
              <Note>
                <Locale.NotKept />
              </Note>
              <ul className={styles.asks}>
                {rest.map(({ id, words }) => (
                  <li key={id}>
                    <span dir="auto" className={styles.words}>
                      {words ?? <Locale.NoReason />}
                    </span>
                  </li>
                ))}
              </ul>
            </>
          ) : null}
        </>
      )}
    </Section>
  )
}

/** Every time what somebody is here was changed: from what, to what, by whom or what, when, and why where somebody said. */
export function Changes({ changes, locale }: { changes: readonly MembershipChange[]; locale: string }) {
  const listed = new Intl.ListFormat(locale, { type: 'unit' })
  return (
    <Section title={<Locale.WhatChanged />}>
      {changes.length === 0 ? (
        <Note>
          <Locale.NoChangesYet />
        </Note>
      ) : (
        <ul className={styles.changes}>
          {changes.map(({ id, statusBefore, status, added, taken, because, through, by, at }) => {
            const day = dayIn(locale, at.toISOString().slice(0, 10))
            return (
              <li key={id}>
                {status === statusBefore ? null : (
                  <p>
                    <span className={styles.part}>
                      <Locale.StatusWas /> <StatusBadge status={statusBefore} gender="other" />
                    </span>{' '}
                    <span className={styles.part}>
                      <Locale.StatusNow /> <StatusBadge status={status} gender="other" />
                    </span>
                  </p>
                )}
                {added.length > 0 ? (
                  <p>
                    <Locale.RolesAdded roles={listed.format(added)} />
                  </p>
                ) : null}
                {taken.length > 0 ? (
                  <p>
                    <Locale.RolesTaken roles={listed.format(taken)} />
                  </p>
                ) : null}
                {because === null ? null : (
                  <p dir="auto" className={styles.words}>
                    {because}
                  </p>
                )}
                <Note>{through === 'operator' ? <Locale.ChangedByOperator day={day} /> : through === 'list' ? <Locale.ChangedByList day={day} /> : by.name === null ? day : <Locale.ChangedBy name={by.name} day={day} />}</Note>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
