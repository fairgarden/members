import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Alert } from '@fairgarden/design/feedback/alert'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { dayIn, isolated, lengthIn } from '@fairgarden/members/lib/hours-written'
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
export function Changes({ changes, locale, isTheirs = false }: { changes: readonly MembershipChange[]; locale: string; /** Whoever is looking is who changed. */ isTheirs?: boolean }) {
  const listed = new Intl.ListFormat(locale, { type: 'unit' })
  return (
    <Section title={<Locale.WhatChanged />}>
      {changes.length === 0 ? (
        <Note>
          <Locale.NoChangesYet />
        </Note>
      ) : (
        <ul className={styles.changes}>
          {changes.map(({ id, statusBefore, status, added, taken, because, until, through, by, meeting, at }) => {
            const day = dayIn(locale, at.toISOString().slice(0, 10))
            // It was over by the time that this service was told of it.
            const wasSuspended = until !== null && status !== 'suspended' && meeting !== null
            return (
              <li key={id}>
                {statusBefore === null ? (
                  <p>
                    <Locale.BecameAMember />
                  </p>
                ) : null}
                {status === statusBefore && (added.length + taken.length > 0 || wasSuspended) ? null : (
                  <p>
                    {statusBefore === null || statusBefore === status ? null : (
                      <span className={styles.part}>
                        <Locale.StatusWas /> <StatusBadge status={statusBefore} gender="other" />
                      </span>
                    )}{' '}
                    <span className={styles.part}>
                      <Locale.StatusNow /> <StatusBadge status={status} gender="other" />
                    </span>
                    {until === null || wasSuspended ? null : (
                      <>
                        {' '}
                        <span className={styles.part}>
                          <Locale.UntilDay day={dayIn(locale, until)} />
                        </span>
                      </>
                    )}
                  </p>
                )}
                {wasSuspended ? (
                  <p>
                    <Locale.SuspensionWas from={dayIn(locale, meeting.heldOn)} until={dayIn(locale, until)} />
                  </p>
                ) : null}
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
                <Note>
                  {meeting ? (
                    <TextLink href={meeting.url}>
                      <Locale.DecidedAt meeting={isolated(meeting.name)} />
                    </TextLink>
                  ) : through === 'operator' ? (
                    <Locale.ChangedByOperator day={day} />
                  ) : through === 'list' ? (
                    <Locale.ChangedByList day={day} />
                  ) : through === 'id' ? (
                    <Locale.ChangedInAccounts day={day} />
                  ) : through === 'documents' ? (
                    <Locale.ChangedByDocuments day={day} />
                  ) : through === 'self' ? (
                    isTheirs ? <Locale.ChangedByYou day={day} /> : <Locale.ChangedByMember day={day} />
                  ) : by.name === null ? (
                    day
                  ) : (
                    <Locale.ChangedBy name={by.name} day={day} />
                  )}
                  {meeting ? <> · {dayIn(locale, meeting.heldOn)}</> : null}
                </Note>
              </li>
            )
          })}
        </ul>
      )}
    </Section>
  )
}
