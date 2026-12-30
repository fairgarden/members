import { redirect } from 'next/navigation'
import { Link as TextLink } from '@fairgarden/design/actions/link'
import { Locale } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/_locales'
import { Years } from '@fairgarden/members/app/[tenant]/[locale]/[prefs]/[flags]/hours/_ui/Years'
import { askOf, duesStandOf, duesYears, toRecordBy } from '@fairgarden/members/lib/dues'
import { isSettled } from '@fairgarden/members/lib/dues-ways'
import { moneyIn } from '@fairgarden/members/lib/dues-written'
import { memberById, yearAt } from '@fairgarden/members/lib/hours'
import { dayIn, monthNamed, yearIn, yearNow, yearOf } from '@fairgarden/members/lib/hours-written'
import { href, signInHref, type Place } from '@fairgarden/members/lib/href'
import { keeperOf } from '@fairgarden/members/lib/keeper'
import { Link } from '@fairgarden/members/lib/link'
import { calledBy } from '@fairgarden/members/lib/listing'
import { isAnswer, type PageProps } from '@fairgarden/members/lib/member-page'
import { duesSaid } from '@fairgarden/members/lib/policy'
import { DuesStateName } from '@fairgarden/members/lib/ui/DuesState'
import { Note, Page, Section } from '@fairgarden/members/lib/ui/Page'
import { viewerOf } from '@fairgarden/members/lib/viewer'
import { LocaleDues } from '../_locales'
import { record } from '../actions'
import { HowTheyPay } from './HowTheyPay'
import { RecordForm } from './RecordForm'
import { hasOfNewcomers, OfNewcomers, Records } from './Said'
import { NothingDue, Parts } from './Ways'
import styles from './dues.module.css'

/** A member's dues in a year, for whoever keeps the record: what is recorded, what they ask for, and the form to record it. */
export async function MemberDuesPage({ params, searchParams, id, year: segment }: PageProps & { id: string; year?: string }) {
  const { tenant, locale } = await params
  const place: Place = { tenant, locale }
  const under = `/dues/member/${encodeURIComponent(id)}`
  const path = segment === undefined ? under : `${under}/${encodeURIComponent(segment)}`
  // Their session ended while they wrote: every word of it is still there, and nothing of the member's.
  const [{ session }, isSent] = await Promise.all([viewerOf(tenant), isAnswer()])
  const found = !session && isSent ? undefined : await keeperOf({ params, searchParams }, path)
  const theirs = found && (await memberById(found.site.tenant, id))
  if (found && !theirs) redirect(href('/dues/everyone', place))
  const thisYear = yearNow()
  const years = theirs ? await duesYears(found.site.tenant, theirs.sub) : []
  // What is late in coming is recorded of a year that has nothing yet, too.
  const year = segment === undefined ? thisYear : yearAt(segment, thisYear, years)
  if (year === undefined) redirect(href(under, place))
  const isNow = year === thisYear
  // As the documents have it for them, by the day they joined.
  const said = theirs && ((await duesSaid(found.site, theirs.joinedAt)) ?? found.said)
  const [dues, asked] = theirs && said ? await Promise.all([duesStandOf(found.site.tenant, theirs, said, year), askOf(found.site.tenant, theirs.sub, year)]) : [undefined, undefined]
  const name = theirs ? calledBy(theirs) : null
  const [last] = dues?.records ?? []
  const { ways, parts } = said && dues ? toRecordBy(said, year, theirs.joinedAt, dues) : { ways: [], parts: [] }
  const isInParts = (dues?.stand.parts.length ?? 0) > 0
  return (
    <Page
      eyebrow={
        <TextLink render={<Link href={isNow ? '/dues/everyone' : `/dues/everyone/${year}`} />}>
          <Locale.EveryonesDues />
        </TextLink>
      }
      title={!theirs ? <Locale.Dues /> : name === null ? <Locale.NoName /> : <bdi>{name}</bdi>}
      lede={theirs ? <LocaleDues.DuesInYear year={yearIn(locale, year)} /> : undefined}
    >
      {asked ? (
        <Section title={<LocaleDues.Asks />}>
          <p dir="auto" className={`${styles.words} ${styles.quoted}`}>
            {asked.words}
          </p>
          <Note>
            <LocaleDues.WrittenOn day={dayIn(locale, asked.at.toISOString().slice(0, 10))} />
          </Note>
          <Note>
            <LocaleDues.BetweenYou />
          </Note>
        </Section>
      ) : null}
      {dues ? (
        <Section title={<LocaleDues.WhatIsRecorded />}>
          <Parts stand={dues.stand} locale={locale} />
          <Records records={dues.records} locale={locale} isFolded={isInParts} />
          {last || isInParts ? null : (
            <Note>
              <Locale.DuesNone />
            </Note>
          )}
          <NothingDue month={dues.stand.next} locale={locale} />
          {said && hasOfNewcomers(said) && yearOf(theirs!.joinedAt.toISOString()) === year ? <OfNewcomers said={said} whose={<LocaleDues.ForNewcomers />} /> : null}
        </Section>
      ) : null}
      <Section title={<LocaleDues.RecordDues />}>
        <Note>
          <LocaleDues.RecordNote />
        </Note>
        {found && theirs?.sub === found.member.sub ? (
          <Note>
            <LocaleDues.OwnRecord />
          </Note>
        ) : null}
        <RecordForm
          action={record.bind(null, place, id, year)}
          name={`of ${id} ${year}`}
          year={year}
          locale={locale}
          whose={found?.member.id ?? null}
          // What is recorded of the whole year is put right in its own words; of a part, there is another each month.
          last={parts.length > 0 ? { for: [], state: '', amount: '', day: '', how: '' } : { for: [], state: last?.state ?? '', amount: last?.amount ?? '', day: last?.day ?? '', how: last?.how ?? '' }}
          parts={parts.map(({ month, state, amount }) => ({
            month,
            name: monthNamed(locale, month),
            isSettled: isSettled(state),
            isPaid: state === 'paid',
            note:
              state === 'none' ? (
                amount && <bdi>{moneyIn(locale, amount)}</bdi>
              ) : (
                <DuesStateName state={state} />
              ),
          }))}
          drawn={last?.nth ?? 0}
          signIn={signInHref(place, path)}
          again={href(path, place)}
        />
      </Section>
      {theirs && dues && (ways.length > 1 || dues.way) ? (
        <Section title={<LocaleDues.HowTheyPay />}>
          <HowTheyPay ways={ways} way={dues.way} picked={dues.picked} joinedAt={theirs.joinedAt} year={year} id={id} whose={found.member.id} isRecorded={false} place={place} path={path} asks={<LocaleDues.HowWillTheyPay />} />
        </Section>
      ) : null}
      {theirs ? <Years years={[...new Set([...years, thisYear - 1])]} shown={year} thisYear={thisYear} under={under} locale={locale} /> : null}
    </Page>
  )
}
