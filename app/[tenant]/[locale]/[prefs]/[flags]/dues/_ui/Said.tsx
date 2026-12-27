import type { ReactNode } from 'react'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import type { DuesRecord } from '@fairgarden/members/lib/dues'
import { monthsNamed, standingOf } from '@fairgarden/members/lib/dues-ways'
import { moneyIn } from '@fairgarden/members/lib/dues-written'
import { dayIn } from '@fairgarden/members/lib/hours-written'
import type { DuesSaid } from '@fairgarden/members/lib/policy'
import { DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { Note } from '@fairgarden/members/lib/ui/Page'
import { Folded } from '@fairgarden/members/lib/ui/Folded'
import { PolicyNote } from '@fairgarden/members/lib/ui/PolicyNote'
import { LocaleDues } from '../_locales'
import styles from './dues.module.css'

export const hasOfNewcomers = ({ afterJoining, prorated }: DuesSaid): boolean => afterJoining.length > 0 || prorated.length > 0

/** What the documents say of whoever joins in the course of the year: when theirs are due, and what they come to. `whose` says whom it is about. */
export const OfNewcomers = ({ said: { afterJoining, prorated }, whose }: { said: DuesSaid; whose?: ReactNode }) => (
  <div className={styles.said}>
    {whose ? <p>{whose}</p> : null}
    {afterJoining.map((one) => (
      <p key={one} dir="auto" className={styles.words}>
        {one}
      </p>
    ))}
    {/* Which of them somebody is, is for them to know: both are said. */}
    {prorated.map(({ when: so, says }) => (
      <p key={says} className={styles.words}>
        {so ? <LocaleDues.ProratedWhen when={so} says={says} /> : prorated.length === 1 ? <LocaleDues.ProratedAlways says={says} /> : <LocaleDues.ProratedOtherwise says={says} />}
      </p>
    ))}
  </div>
)

/** What the organization's documents say of this year's dues, in their own words. Of newcomers, to them, and to whoever keeps the record. */
export const Said = ({ said, joinedThisYear, keeps }: { said: DuesSaid; joinedThisYear: boolean; keeps: boolean }) => (
  <div className={styles.said}>
    {[said.words, said.payment, ...said.collected].map((one) =>
      one ? (
        <p key={one} dir="auto" className={styles.words}>
          {one}
        </p>
      ) : null
    )}
    {said.isNotDueYet ? (
      <p>
        <LocaleDues.NotDueYet />
      </p>
    ) : null}
    {hasOfNewcomers(said) ? (
      joinedThisYear ? (
        <OfNewcomers said={said} whose={<LocaleDues.JoinedThisYear />} />
      ) : said.isNotDueYet ? (
        // They joined as the last year ended: what they pay for this one is as for anybody.
        <OfNewcomers said={{ ...said, prorated: [] }} />
      ) : keeps ? (
        <OfNewcomers said={said} whose={<LocaleDues.ForNewcomers />} />
      ) : null
    ) : null}
    <PolicyNote>
      <Locale.WhoAsks />
    </PolicyNote>
  </div>
)

/** An amount as the page's language has it, or in the words it was written in: the same way round beside whatever it is. */
export const Much = ({ record: { amount, thousandths, currency }, locale }: { record: Pick<DuesRecord, 'amount' | 'thousandths' | 'currency'>; locale: string }) => <bdi>{thousandths === null ? amount : moneyIn(locale, { thousandths, currency })}</bdi>

/** Who recorded it, and when; and that it was of their own dues, where whoever keeps the record pays some too. */
const RecordedWhen = ({ record: { by, isOwn }, day }: { record: DuesRecord; day: string }) =>
  by.name === null ? <LocaleDues.RecordedOn day={day} /> : isOwn ? <LocaleDues.RecordedOwn name={by.name} day={day} /> : <LocaleDues.RecordedBy name={by.name} day={day} />

/** One thing that was recorded: how it stands, how much and when, how, and who recorded it. */
const Recorded = ({ record, locale }: { record: DuesRecord; locale: string }) => (
  <li>
    <p>
      <DuesStateName state={record.state} />
      {record.amount === null ? null : (
        <>
          {' · '}
          <Much record={record} locale={locale} />
        </>
      )}
      {record.day === null ? null : (
        <>
          {' · '}
          <bdi>
            <time dateTime={record.day}>{dayIn(locale, record.day)}</time>
          </bdi>
        </>
      )}
    </p>
    {record.months === null ? null : (
      <p>
        <LocaleDues.RecordedFor months={monthsNamed(locale, record.months)} />
      </p>
    )}
    {record.how === null ? null : (
      <p dir="auto" className={styles.words}>
        {record.how}
      </p>
    )}
    <Note>
      <RecordedWhen record={record} day={dayIn(locale, record.at.toISOString().slice(0, 10))} />
    </Note>
  </li>
)

/** What is recorded of somebody's dues in a year: what counts, and under it what was recorded before. Folded away where a table of the months says most of it already. */
export function Records({ records, locale, isFolded = false }: { records: readonly DuesRecord[]; locale: string; isFolded?: boolean }) {
  const counting = new Set(standingOf(records).map(({ record }) => record.nth))
  // Taken back altogether, it is the last that says so.
  if (records[0] && counting.size === 0) counting.add(records[0].nth)
  const [now, before] = [records.filter(({ nth }) => counting.has(nth)), records.filter(({ nth }) => !counting.has(nth))]
  if (now.length === 0) return null
  const all = (
    <>
      <ul className={styles.records}>
        {now.map((record) => (
          <Recorded key={record.nth} record={record} locale={locale} />
        ))}
      </ul>
      {before.length > 0 ? (
        <>
          <Note>
            <LocaleDues.RecordedBefore />
          </Note>
          <ul className={styles.records}>
            {before.map((record) => (
              <Recorded key={record.nth} record={record} locale={locale} />
            ))}
          </ul>
        </>
      ) : null}
    </>
  )
  return isFolded ? <Folded name={<LocaleDues.AllRecorded count={records.length} />}>{all}</Folded> : all
}
